/* Studio Piksel Hara — Layar Galeri & Ruang Kerja Pro (Fase 1 + Fase 2 + Fase 3):
   - Galeri proyek IndexedDB dengan pratinjau tajam & quick-preset
   - Ruang kerja Zen Canvas First (mobile satu tangan full-viewport tanpa tertutup bottom nav + desktop dock)
   - Fase 2: Dock Tabbed (Warna & Palet + Multi-Layer Pro), 4 Alat Seleksi + Floating Selection,
     Modal Transformasi Tajam (Balik, Putar 90°, RotSprite, Skala Nearest), & Ukuran/Pangkas/Auto-Trim Kanvas
   - Fase 3: Simetri Real-Time (6 mode + sumbu geser), Dithering Brush & Gradient Dither (Bayer 2/4/8, Checker, Noise),
     Shading Brush (Lighten/Darken + Hue-Shift), Custom Stamp Brush, Efek 1-Ketuk (Auto-Outline, Drop Shadow,
     Color Swap, HSB, Invert, Desaturate), Tiled Mode 3×3 Seamless, Isometric Grid 2:1, & Reference Image Overlay */

import { esc } from '../core/dom.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { state as appState, save as saveApp } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock, touch } from '../notes/note-model.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import {
  PRESET_KANVAS, buatProyekBaru, buatRiwayat, buatSnapshotStruktur, renderKeKanvas,
  ambilCelAktif, komposisiFrame,
  tambahLayer, tambahGroupLayer, tambahAdjustmentLayer,
  hapusLayer, duplikatLayer, gabungKeBawah, geserUrutanLayer, kunciCel,
} from './mesin.js?v=20261216024527';
import {
  ubahUkuranKanvas, pangkasKanvas, hitungBboxKonten,
} from './seleksi-transform.js?v=20261216024527';
import {
  MODE_SIMETRI, POLA_DITHER,
} from './artistik.js?v=20261216024527';
import {
  WARNA_TAG, tambahFrame, duplikatFrame, hapusFrame,
  aturDurasiFrame, aturFpsSemuaFrame, tautkanCel, lepasTautanCel,
  tambahTag, hapusTag, buatPemutarAnimasi,
} from './animasi.js?v=20261216024527';
import {
  encodeGifAnimasi, buatSpriteSheet, spriteSheetKeKanvas,
  eksporZipPerFrame, serialisasiHarapx, deserialisasiHarapx,
} from './ekspor-industri.js?v=20261216024527';
import { pixelateRgbaKeBuffer, gambarKeRgba } from './pixelate.js?v=20261216024527';
import {
  PALET_KURASI, cariPalet, hexKeU32, u32KeHex, u32KeRgba, rgbaKeU32, rgbKeHsv, hsvKeRgb,
  buatRampHueShift, uraiBerkasPalet, buatTeksGpl,
} from './warna.js?v=20261216024527';
import {
  daftarProyek, muatProyek, simpanProyek, hapusProyek, duplikatProyek,
} from './simpan.js?v=20261216024527';
import { buatKontrolKanvas } from './kanvas-view.js?v=20261216024527';
import { renderIsiPalet, pasangSeretSv } from './panel-palet.js?v=20261216024527';
import { renderIsiLayer } from './panel-layer.js?v=20261216024527';
import { renderIsiTimeline } from './panel-timeline.js?v=20261216024527';
import { renderTeksDariHex } from './teks-piksel.js?v=20261216024527';
import {
  ekstrakTilesetDariProyek, buatKanvasTileset, buatTilemapTiledJson,
} from './tilemap.js?v=20261216024527';
import {
  PRESET_SUASANA_PALET, ekstrakPaletDariProyek, terapkanPaletteSwap,
  remapKePalet, kuantisasiWarnaProyek,
} from './palet-remap.js?v=20261216024527';
import {
  buatFrameTween, terapkanMotionTrail, eksporWebpStiker, eksporWebmAnimasi,
} from './animasi-lanjut.js?v=20261216024527';
import {
  renderModalTeks, renderModalTilemap, renderModalRemap,
  renderModalTween, renderMenuCepatJempol,
} from './panel-fase6.js?v=20261216024527';
import {
  kunciBufferKePalet, efekAutoAA, efekSelOut, efekRimLight, efekDoubleOutline,
  efekInlineHighlight, efekBevelEmboss, efekInnerGlowShadow,
  deteksiCleanUp, perbaikiDoubles, perbaikiOrphans,
  hitungHistogram, efekLevels, PRESET_CURVES, efekCurves, efekColorBalance,
  PRESET_GRADIENT_MAP, efekGradientMap, efekPosterize, efekThreshold,
  efekChromaticAberration, efekPixelBloom, efekVignette, efekSharpen,
} from './finishing.js?v=20261216024527';
import {
  renderModalFinishing, renderHistogramSvg, renderKurvaSvg,
} from './panel-fase7.js?v=20261216024527';
import {
  efekAutoShading, hasilkanNormalMap, hasilkanHeightMap, hasilkanEmissionMap,
  hasilkanSpecularMap, pratinjauCahayaNormal, NORMAL_8_ARAH,
  offsetSeamless, blendingTepiSeamless, hasilkanAutotile16, hasilkanAutotile47,
  hapusLatarOtomatis,
} from './gamedev.js?v=20261216024527';
import { POLA_FILL } from './alat-lanjut.js?v=20261216024527';
import { renderModalGameDev } from './panel-fase8.js?v=20261216024527';
import {
  hasilkanSecondaryMotion, hasilkanIdleBounce, hasilkanSquashStretch,
  hasilkanSmearFrame, sisipkanImpactFlash, geserLintasFrame,
  normalisasiMetaProyek, eksporCollisionJson, sinkronTimelineKeBpm,
  ambilInfoAudioAktif,
} from './pro-animasi.js?v=20261216024527';
import {
  encodeApngAnimasi, upscaleBuffer, terapkanEfekCrt, buatSpriteSheetMaxRects,
  buatTilesetTsx, encodeAsepriteFile, parseAsepriteRingkas, parseAsepritePenuh,
  buatTemplateGodotTres, buatTemplateUnityMeta, buatTemplatePhaserJson,
  buatTemplateCssSprite, buatTemplateSvgPixel,
} from './pro-ekspor.js?v=20261216024527';
import {
  auditFrekuensiWarna, buatHeatmapWarna, buatMacroRecorder,
  buatSnapshotProyek, pulihkanSnapshotProyek,
  simpanSnapshotsKeLokal, muatSnapshotsDariLokal,
  buatTemplateFontKustom, simpanFontKustom, eksporBmFontJson,
  SLOT_EKSPRESI_8,
} from './pro-pipeline.js?v=20261216024527';
import { renderModalPro, renderCommandPalettePx } from './panel-fase9.js?v=20261216024527';
import {
  PRESET_CYCLE, renderPratinjauVfxFrame, hasilkanVfxPartikel,
  ekstrakWarnaAktifUntukCycle, bakePaletteCycle,
  buatTimelapseRecorder, encodeTimelapseGif,
} from './motion-magic.js?v=20261216024527';
import { renderModalFase11 } from './panel-fase11.js?v=20261216024527';
import {
  buatRigDefault, normalisasiRig, hitungTransformDuniaRig, evaluasiRigPose,
  renderPoseRig, bakeRigKeTimeline,
  buatStatePlaytest, langkahPlaytest, gambarStageParallax,
  aktifkanModeIndeks, ubahWarnaSlotIndeks, terapkanVarianIndeks,
  resetWarnaIndeks, nonaktifkanModeIndeks,
} from './rig-engine.js?v=20261216024527';
import { renderModalFase12 } from './panel-fase12.js?v=20261216024527';
import {
  hasilkanTeksturProsedural, petaKubusIsometrik,
  terapkanTeksturKeLayer, terapkanKubusIsoKeLayer,
  hasilkanPaletMood, saranNamaLayerDanTag, terapkanSaranNama,
  tanyaAiStudio,
} from './world-ai.js?v=20261216024527';
import { renderModalFase13, renderInspectorHtml } from './panel-fase13.js?v=20261216024527';

const pxIco = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

const DAFTAR_ALAT = [
  { id: 'pensil', nama: 'Pensil', key: 'B', svg: '<path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>' },
  { id: 'hapus', nama: 'Penghapus', key: 'E', svg: '<path d="m7 21-4.3-4.3a2 2 0 0 1 0-2.8L12.6 4a2 2 0 0 1 2.8 0l5.9 5.9a2 2 0 0 1 0 2.8L13 21Z"/><path d="M22 21H7"/>' },
  /* Fase 3: Kuas Artistik Pro */
  { id: 'dither', nama: 'Kuas Dither', key: 'D', svg: '<rect x="4" y="4" width="4" height="4"/><rect x="12" y="4" width="4" height="4"/><rect x="8" y="8" width="4" height="4"/><rect x="16" y="8" width="4" height="4"/><rect x="4" y="12" width="4" height="4"/><rect x="12" y="12" width="4" height="4"/><rect x="8" y="16" width="4" height="4"/><rect x="16" y="16" width="4" height="4"/>' },
  { id: 'grad-dither', nama: 'Gradien Dither', key: 'J', svg: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M9 4v16M15 4v16" stroke-dasharray="2 2"/>' },
  { id: 'shading', nama: 'Kuas Shading', key: 'S', svg: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none" opacity="0.55"/>' },
  { id: 'stamp', nama: 'Kuas Stamp', key: 'K', svg: '<path d="M5 20h14"/><path d="M7 16h10l-1-4H8l-1 4Z"/><path d="M10 12V7a2 2 0 1 1 4 0v5"/>' },
  /* Bentuk & Isi */
  { id: 'garis', nama: 'Garis', key: 'L', svg: '<path d="M5 19 19 5"/><circle cx="5" cy="19" r="1.5"/><circle cx="19" cy="5" r="1.5"/>' },
  { id: 'persegi', nama: 'Persegi', key: 'U', svg: '<rect x="4" y="5" width="16" height="14" rx="1.2"/>' },
  { id: 'elips', nama: 'Elips', key: 'O', svg: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>' },
  { id: 'poligon', nama: 'Poligon', key: 'P', svg: '<polygon points="12 3 21 9.5 17.5 20 6.5 20 3 9.5"/>' },
  { id: 'ember', nama: 'Ember Cat', key: 'G', svg: '<path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="M20 15c1.5 2 2 3.2 2 4a2 2 0 1 1-4 0c0-.8.5-2 2-4Z"/>' },
  { id: 'pipet', nama: 'Pipet', key: 'I', svg: '<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3Z"/>' },
  { id: 'ganti-warna', nama: 'Ganti Warna', key: 'R', svg: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>' },
  /* Fase 2: Alat Seleksi Presisi */
  { id: 'sel-kotak', nama: 'Seleksi Kotak', key: 'M', svg: '<rect x="4" y="5" width="16" height="14" rx="1" stroke-dasharray="3 2.5"/>' },
  { id: 'sel-elips', nama: 'Seleksi Elips', key: 'C', svg: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5" stroke-dasharray="3 2.5"/>' },
  { id: 'sel-lasso', nama: 'Lasso', key: 'Q', svg: '<path d="M7 18c-3-1.5-4.5-4.5-3.5-7.5S8 5 12.5 5s8 2.5 7.5 6.5-3.5 6-8 6.5c-1.5.2-3 1.5-2.5 3 .5 1.3 2.5 1.5 3.5.5"/>' },
  { id: 'sel-wand', nama: 'Magic Wand', key: 'W', svg: '<path d="m15 4-1 2.5L11.5 7.5 14 8.5 15 11l1-2.5 2.5-1L16 6.5Z"/><path d="m3 21 9-9"/>' },
  /* Fase 6: Teks Piksel & Tilemap Stamp */
  { id: 'teks', nama: 'Teks Piksel', key: 'T', svg: '<path d="M4 6h16M12 6v14M8 20h8"/>' },
  { id: 'tilemap', nama: 'Stempel Tile', key: 'V', svg: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1" stroke-dasharray="2 2"/>' },
  /* Fase 8: Smart Assistive & Game-Dev Tools */
  { id: 'bezier', nama: 'Kurva Bézier', key: 'Y', svg: '<path d="M4 18C6 6 18 6 20 18"/><circle cx="4" cy="18" r="1.5"/><circle cx="20" cy="18" r="1.5"/><circle cx="12" cy="6" r="1.5"/>' },
  { id: 'spray', nama: 'Airbrush / Spray', key: 'A', svg: '<circle cx="8" cy="8" r="1"/><circle cx="12" cy="6" r="1"/><circle cx="16" cy="9" r="1"/><circle cx="10" cy="12" r="1"/><circle cx="14" cy="13" r="1"/><circle cx="7" cy="16" r="1"/><circle cx="17" cy="16" r="1"/><circle cx="12" cy="18" r="1"/>' },
  { id: 'smudge', nama: 'Smudge Mix', key: 'N', svg: '<path d="M4 17c4-2 6-10 10-10s2 8 6 6"/>' },
  { id: 'bentuk-iso', nama: 'Bentuk Isometrik', key: 'Z', svg: '<polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>' },
  { id: 'normal-kuas', nama: 'Kuas Normal', key: 'F', svg: '<circle cx="12" cy="12" r="8"/><path d="M12 12V6M12 12l4 3"/>' },
  { id: 'tangan', nama: 'Geser', key: 'H', svg: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10V5a2 2 0 0 0-4 0v9"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2a8 8 0 0 1-7.4-5l-1.9-4.7a2 2 0 0 1 3.4-2L7 12"/>' },
];

const ALAT_SELEKSI_SET = new Set(['sel-kotak', 'sel-elips', 'sel-lasso', 'sel-wand']);
const JANGKAR_GRID = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];

const riwayat = buatRiwayat();
let proyekAktif = null;
let kontrolKanvas = null;
let timerSimpan = 0;
let daftarCache = [];
let modalAktif = null; // 'baru' | 'ekspor' | 'transform' | 'kanvas' | 'efek' | 'tampilan' | 'animasi' | 'pixelate' | null
let panelPaletMobileBuka = false;
let tabDockAktif = 'palet'; // 'palet' | 'layer'
let tabEksporAktif = 'png'; // 'png' | 'gif' | 'sheet' | 'arsip'
let jangkarKanvas = 'mc';
let warnaTagPilihan = WARNA_TAG[0];
let terpasangGlobal = false;
let refImgCache = null;

/* State Fase 6 (P6.1–P6.5) */
let thumbMenuBuka = false;
const stTeks = {
  teks: 'HARA',
  font: 'retro5x7',
  skala: 1,
  jarakHuruf: 1,
  jarakBaris: 2,
  rata: 'tengah',
  outline: true,
  outlineHex: '#11131a',
  bayangan: false,
};
const stTile = {
  tiles: [],
  pilihIdx: 0,
};
const stRemap = {
  tab: 'swap',       // 'swap' | 'palet' | 'quant'
  cakupan: 'semua',  // 'cel' | 'layer' | 'semua'
  peta: {},
  targetId: 'mood:malam',
  mode: 'luminansi', // 'terdekat' | 'luminansi'
  dither: false,
  jumlah: 8,
};
const stTween = {
  jumlah: 4,
  dx: 8,
  dy: 0,
  sudut: 0,
  alphaAkhir: 100,
  easing: 'ease-in-out',
  jejak: 0,
  pakaiWarnaJejak: false,
  warnaJejakHex: '#38bdf8',
};

/* State Fase 7: Finishing Touches, Color Mastering & Clean-Up */
const stF7 = {
  tab: 'finishing',        // 'finishing' | 'warna' | 'cleanup'
  subWarna: 'levels',      // 'levels' | 'curves' | 'balance' | 'gradmap' | 'fx'
  cakupan: 'cel',          // 'cel' | 'semua' | 'tag'
  kunciPalet: false,
  tampilAsli: false,
  prevFin: 'aa',
  sudut: 225,              // sudut arah cahaya (↖ atas-kiri klasik)
  kekuatan: 55,
  radius: 2,
  aaLevel: 'sedang',
  aaJagaSiluet: true,
  warnaFxHex: '',
  warnaFx2Hex: '',
  lvlCh: 'rgb',
  lvlInBlack: 0,
  lvlGamma: 1,
  lvlInWhite: 255,
  lvlOutBlack: 0,
  lvlOutWhite: 255,
  kurvaPreset: 'linear',
  kurvaTitik: [0, 64, 128, 192, 255],
  balShR: 0, balShB: 0,
  balMidR: 0, balMidG: 0,
  balHiR: 0, balHiB: 0,
  gradMapId: PRESET_GRADIENT_MAP[0]?.id || 'sunset',
  gradMapDither: false,
  bloomThr: 185,
  caDx: 1,
  vigDither: true,
  postLevel: 4,
  thrVal: 128,
  diagCache: null,
};

/* State Fase 8: Game-Dev & Smart Assistive */
const stF8 = {
  tab: 'relight',          // 'relight' | 'pbr' | 'tile' | 'guide'
  sudut: 225,
  elevasi: 45,
  kekuatan: 58,
  hueShift: true,
  dither: false,
  kunciPalet: false,
  pbrView: 'lit',          // 'lit' | 'normal' | 'height' | 'emission' | 'specular'
  normalStr: 2.6,
  emisThr: 185,
  invertY: false,
  tileBlendW: 4,
  tileDither: false,
  autoMode: '16',          // '16' | '47'
  autoTepiHex: '#1a1c2c',
  autoTebal: 2,
  bgTol: 18,
  bgDeFringe: true,
};

/* State Fase 9: Pro Pipeline, Animasi Lanjutan & Ekosistem Hara */
const macroRec = buatMacroRecorder();
const snapshotsF9 = [];
const stF9 = {
  tab: 'anim',
  jmlFrame: 4,
  amp: 1.6,
  bpm: 120,
  apngSkala: 2,
  upscaleAlgo: 'scale2x',
  fontNama: 'Hara Pixel 5x7',
  fontChar: 'A',
  fontGrid: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  fontAktifObj: null,
  karId: '',
  slotEkspresi: 'bahagia',
  karSkala: 8,
  cmdQuery: '',
  snapProyekId: '',
  karListCache: [],
  musikInfoCache: { tersedia: false, judul: '', bpmSaran: 120 },
};

/* State Fase 11: Motion & Magic (VFX Partikel, Palette Cycling, Time-Lapse) */
const timelapseRec = buatTimelapseRecorder({ maksLangkah: 120, persisten: true });
let timerCycle = null;
let timerVfxPrev = null;
let timerTlPlay = null;
const stF11 = {
  tab: 'vfx',
  vfxJenis: 'api',
  vfxFrames: 6,
  vfxPadat: 22,
  vfxUkuran: 1,
  vfxDurasi: 85,
  vfxSeed: 42,
  vfxGlow: true,
  vfxLockPal: false,
  vfxPrevFrame: 0,
  cyclePreset: 'air',
  cycleColors: PRESET_CYCLE[0].warna.slice(),
  cycleMode: 'forward',
  cycleMs: 120,
  tlProyekId: '',
  tlIdx: 0,
  tlSpeed: 2,
  tlSkala: 2,
  tlPlaying: false,
};

/* State Fase 12: Pro Rig, Parallax Playtest & True Live Indexed-Color Mode */
let timerRigPrev = null;
let rafStage = null;
let lastStageTs = 0;
const stageInput = { left: false, right: false, jump: false };
const stageState = buatStatePlaytest({ stageW: 360, stageH: 192, groundH: 34 });
const stF12 = {
  tab: 'rig',
  rigPreset: 'walk',
  rigFrames: 6,
  rigDurasi: 100,
  rigPlaying: true,
  rigOverlay: true,
  rigPhase: 0,
  stageSkala: 2,
  stageSpeed: 135,
  stageBg: 0.15,
  stageMid: 0.42,
};

/* State Fase 13: Texture & World, Floating Split-View Inspector & AI Studio */
let refInspImg = null;
let dragInsp = null;
const stF13 = {
  tab: 'tekstur',
  isoMode: false,
  jenis: 'fbm',
  biome: 'batu',
  skala: 4,
  seed: 42,
  dither: true,
  shading: true,
  lockPal: false,
  inspX: 16,
  inspY: 16,
  inspScale: 1,
  refUrl: '',
  refZoom: 1.0,
  refGray: false,
  moodQuery: 'gua kristal gelap',
  moodResult: null,
  promptOffset: 0,
  aiReply: '',
  aiSumber: 'offline',
};

/* State Fase 5: Impor & Pixelate Foto */
let pixSumber = null; // { data, w, h, nama }
const pixOpsi = {
  lebar: 48,
  tinggi: 48,
  palet: 'proyek', // 'proyek' | 'auto8' | 'auto16' | 'auto32' | paletId
  dither: 'bayer4', // 'none' | 'bayer4' | 'floyd'
  fit: 'contain',   // 'contain' | 'cover'
  kontras: 10,
  saturasi: 15,
};

const isLayarKecil = () => typeof window !== 'undefined' && window.innerWidth <= 680;

const opsi = {
  alat: 'pensil',
  ukuranKuas: 1,
  bentukKuas: 'kotak',
  pixelPerfect: true,
  isiBentuk: false,
  emberGlobal: false,
  toleransi: 0,
  modeSeleksi: 'ganti',
  tampilGrid: true,
  subGrid: 8,
  modePresisi: false,
  tampilMini: !isLayarKecil(),
  /* Fase 3: Simetri, Dither, Shading, & Mode Viewport */
  simetri: 'off',
  simetriX: null,
  simetriY: null,
  simetriSegmen: 6,
  ditherPola: 'bayer4',
  ditherDensitas: 50,
  ditherTransparan: false,
  shadingMode: 'darken',
  shadingKekuatan: 14,
  shadingHueShift: true,
  tiledMode: false,
  isoGrid: false,
  refTampil: true,
  refOpacity: 45,
  refDiAtas: false,
  /* Fase 4: Timeline Animasi, Onion Skinning, & Pemutar Real-Time */
  timelineBuka: false,
  modePutar: 'loop',
  kecepatanPutar: 1,
  tagAktifId: '',
  pakaiFpsGlobal: false,
  fps: 8,
  sedangPutarAnimasi: false,
  onionAktif: false,
  onionSebelum: 2,
  onionSesudah: 1,
  onionOpasitas: 38,
  onionLoop: false,
  onionDiAtas: false,
  /* Fase 6: Tilemap Mode */
  tileUkuran: 16,
  tileAktifBuf: null,
  tileFlipH: false,
  tileFlipV: false,
  tileRot: 0,
  tileHapusMode: false,
  tileGridTampil: false,
  /* Fase 7: Inspeksi Non-Destruktif */
  cekGrayscale: false,
  cekSiluet: false,
  cekCleanUp: false,
  /* Fase 8: Smart Bucket, Stabilizer, Bentuk, Live Light & Guides */
  emberTutupCelah: false,
  emberFillBehind: false,
  emberPakaiRef: false,
  emberPola: 'solid',
  lazyRadius: 0,
  sprayKepadatan: 30,
  smudgeKekuatan: 55,
  smudgeDither: true,
  bentukJenis: 'kubus-iso',
  normalArahIdx: 4,
  liveLightAktif: false,
  liveLightSudut: 225,
  liveLightElev: 45,
  liveLightNormalStr: 2.6,
  guideThirds: false,
  guideGolden: false,
  guideAnatomi: false,
  guideSafe: false,
  guidePersp: 0,
  /* Fase 9: Shake, Pivot/Hitbox & Buta Warna */
  shakeAmp: 0,
  tampilPivotHitbox: false,
  butaWarna: 'off',
  /* Fase 11: Live Palette Cycling */
  cycleAktif: false,
  cycleColors: [],
  cycleMode: 'forward',
  cycleStep: 0,
  /* Fase 13: Floating Split-View 1:1 & Ref Inspector */
  tampilInspector: false,
  warnaPrimer: hexKeU32('#41a6f6'),
  warnaSekunder: hexKeU32('#1a1c2c'),
  riwayatWarna: [hexKeU32('#41a6f6'), hexKeU32('#ffcd75'), hexKeU32('#ef7d57'), hexKeU32('#38b764'), hexKeU32('#f4f4f4'), hexKeU32('#1a1c2c')],
};

const pemutar = buatPemutarAnimasi({
  getProyek: () => proyekAktif,
  getOpsiPutar: () => opsi,
  onFrameUbah: idx => {
    kontrolKanvas?.segarkan();
    sorotFrameAktifTimeline(idx);
    segarkanBadgeFrame();
  },
  onStatusUbah: aktif => {
    opsi.sedangPutarAnimasi = aktif;
    segarkanTimelineDom();
    kontrolKanvas?.segarkan();
  },
});

function sorotFrameAktifTimeline(idx) {
  const tl = document.getElementById('px-tl');
  if (!tl || tl.hidden || !proyekAktif) return;
  const la = proyekAktif.layerAktif || 0;
  tl.querySelectorAll('[data-px-tl-f]').forEach(b => b.classList.toggle('on', Number(b.dataset.pxTlF) === idx));
  tl.querySelectorAll('[data-px-tl-cel]').forEach(b => {
    const [li, fi] = b.dataset.pxTlCel.split(':').map(Number);
    b.classList.toggle('col-on', fi === idx);
    b.classList.toggle('on', fi === idx && li === la);
  });
}

function segarkanBadgeFrame() {
  const b = document.getElementById('px-tl-btn-cnt');
  if (b && proyekAktif) {
    const n = proyekAktif.frame?.length || 1;
    b.textContent = n > 1 ? `${(proyekAktif.frameAktif || 0) + 1}/${n}` : '';
  }
}

function segarkanTimelineDom() {
  const tl = document.getElementById('px-tl');
  if (!tl || !proyekAktif) return;
  tl.hidden = !opsi.timelineBuka;
  if (opsi.timelineBuka) {
    tl.innerHTML = renderIsiTimeline(proyekAktif, opsi, pemutar.sedangPutar());
  }
  segarkanBadgeFrame();
}

function sinkronKelasBody(aktif) {
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('px-ws-aktif', !!aktif);
  }
}

function catatWarnaBaru(u) {
  const bersih = u >>> 0;
  opsi.riwayatWarna = [bersih, ...opsi.riwayatWarna.filter(x => x !== bersih)].slice(0, 16);
}

function jadwalSimpan() {
  if (!proyekAktif) return;
  segarkanInspector1x();
  const st = document.getElementById('px-save-st');
  if (st) st.textContent = tr('Menyimpan…');
  clearTimeout(timerSimpan);
  timerSimpan = setTimeout(async () => {
    if (!proyekAktif) return;
    timelapseRec.rekamProyek(proyekAktif);
    await simpanProyek(proyekAktif);
    const s2 = document.getElementById('px-save-st');
    if (s2) s2.textContent = tr('Tersimpan');
  }, 450);
}

/** Jalankan aksi struktural (Layer / Resize / Crop) yang otomatis tercatat di Undo Stack. */
function jalankanAksiStruktur(fn) {
  if (!proyekAktif) return false;
  pemutar.berhenti();
  kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
  const sebelum = buatSnapshotStruktur(proyekAktif);
  const ok = fn(proyekAktif);
  if (!ok) return false;
  const sesudah = buatSnapshotStruktur(proyekAktif);
  riwayat.dorongStruktur(sebelum, sesudah);
  segarkanDockDom();
  segarkanTimelineDom();
  segarkanTombolRiwayat();
  segarkanInfoDimensi();
  kontrolKanvas?.segarkan();
  jadwalSimpan();
  return true;
}

function segarkanInfoDimensi() {
  const badge = document.getElementById('px-dim-badge');
  if (badge && proyekAktif) badge.textContent = `${proyekAktif.lebar}×${proyekAktif.tinggi}`;
}

export function pixelView() {
  return `<div class="px-root" id="px-root"></div>`;
}

function renderGaleriHtml() {
  const kartu = daftarCache.map(p => {
    const tgl = new Date(p.diubah || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const jmlFrame = Array.isArray(p.frame) ? p.frame.length : 1;
    return `<article class="px-card" data-px-buka="${esc(p.id)}">
      <div class="px-card-thumb">
        <div class="px-card-frame">
          ${p.thumb ? `<img src="${p.thumb}" alt="${esc(p.nama)}" loading="lazy" decoding="async">` : `<span class="px-thumb-ph">${p.lebar}×${p.tinggi}</span>`}
        </div>
        <span class="px-card-dim">${p.lebar}×${p.tinggi}${jmlFrame > 1 ? ` · ${jmlFrame}f` : ''}</span>
      </div>
      <div class="px-card-meta">
        <div class="px-card-t">${esc(p.nama)}</div>
        <div class="px-card-s">${esc(tgl)}</div>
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
        <p class="px-sub">${esc(tr('Editor Pixel Art pro 100% offline dengan Multi-Layer, Seleksi Presisi, RotSprite, Simetri, Dithering, Animasi GIF & Sprite Sheet.'))}</p>
      </div>
      <div class="px-hero-acts">
        <button type="button" class="px-btn-sec" data-px-modal="pixelate">${pxIco('i-img')} ${esc(tr('Pixelate Foto'))}</button>
        <label class="px-btn-sec" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px">
          ${pxIco('i-dl')} ${esc(tr('Impor .harapx'))}
          <input type="file" accept=".harapx,.json" data-px-impor-harapx hidden>
        </label>
        <button type="button" class="px-btn-pri" data-px-modal="baru">${pxIco('i-plus')} ${esc(tr('Kanvas Baru'))}</button>
      </div>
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
  const adaSel = !!kontrolKanvas?.adaSeleksi?.();
  const adaFloat = !!kontrolKanvas?.adaFloating?.();

  /* Indikator cepat Simetri & Tiled aktif agar pengguna selalu sadar mode aktif */
  if (opsi.simetri !== 'off') {
    const lbl = MODE_SIMETRI.find(m => m.id === opsi.simetri)?.label || opsi.simetri;
    parts.push(`<button type="button" class="px-opt-pill on" data-px-modal="tampilan">${pxIco('i-flip')} ${esc(tr('Simetri'))}: ${esc(tr(lbl))}</button>`);
  }
  if (opsi.tiledMode) {
    parts.push(`<button type="button" class="px-opt-pill on" data-px-toggle="tiledMode">${pxIco('i-grid-canvas')} 3×3</button>`);
  }

  if (a === 'pensil' || a === 'hapus' || a === 'garis' || a === 'persegi' || a === 'elips' || a === 'poligon' || a === 'dither' || a === 'shading' || a === 'bezier' || a === 'spray' || a === 'smudge' || a === 'bentuk-iso' || a === 'normal-kuas') {
    parts.push(`<label class="px-opt-grp"><span>${esc(tr('Ukuran'))} <b>${opsi.ukuranKuas}px</b></span>
      <input type="range" data-px-uk min="1" max="16" value="${opsi.ukuranKuas}"></label>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.bentukKuas === 'kotak' ? ' on' : ''}" data-px-bentuk="kotak" title="${esc(tr('Kuas kotak'))}">${pxIco('i-square')}</button>
      <button type="button" class="px-opt-pill${opsi.bentukKuas === 'bulat' ? ' on' : ''}" data-px-bentuk="bulat" title="${esc(tr('Kuas bulat'))}">${pxIco('i-circle')}</button>`);
  }
  if (a === 'pensil' || a === 'hapus' || a === 'dither' || a === 'shading' || a === 'spray' || a === 'normal-kuas') {
    parts.push(`<label class="px-opt-grp" title="${esc(tr('Lazy Mouse Stabilizer anti-getar'))}"><span>${esc(tr('Stabil'))} <b id="px-lz-v">${opsi.lazyRadius}</b></span>
      <input type="range" data-px-lazy min="0" max="10" value="${opsi.lazyRadius}"></label>`);
  }
  if (a === 'pensil') {
    parts.push(`<button type="button" class="px-opt-pill${opsi.pixelPerfect ? ' on' : ''}" data-px-toggle="pixelPerfect" title="${esc(tr('Hapus sudut L otomatis pada kuas 1px'))}">${pxIco('i-sparkle')} ${esc(tr('Pixel-Perfect'))}</button>`);
  }
  if (a === 'bezier') {
    parts.push(`<span class="px-opt-note">${esc(tr('Ketuk 3 titik: Awal → Akhir → Lengkung'))}</span>`);
    parts.push(`<button type="button" class="px-opt-pill" data-px-bez-batal>${pxIco('i-x')} ${esc(tr('Batal'))}</button>`);
  }
  if (a === 'spray') {
    parts.push(`<label class="px-opt-grp"><span>${esc(tr('Densitas'))} <b id="px-spr-v">${opsi.sprayKepadatan}%</b></span>
      <input type="range" data-px-spr-dens min="10" max="100" step="5" value="${opsi.sprayKepadatan}"></label>`);
  }
  if (a === 'smudge') {
    parts.push(`<label class="px-opt-grp"><span>${esc(tr('Kekuatan'))} <b id="px-smg-v">${opsi.smudgeKekuatan}%</b></span>
      <input type="range" data-px-smg-kek min="15" max="100" step="5" value="${opsi.smudgeKekuatan}"></label>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.smudgeDither ? ' on' : ''}" data-px-toggle="smudgeDither">Dither</button>`);
  }
  if (a === 'bentuk-iso') {
    parts.push(`<select class="px-sel" data-px-bentuk-jenis aria-label="${esc(tr('Jenis Bentuk'))}">
      ${[['kubus-iso', 'Kubus Iso'], ['tangga-iso', 'Tangga Iso'], ['bintang', 'Bintang'], ['gear', 'Gear'], ['kapsul', 'Kapsul']].map(([v, lb]) =>
        `<option value="${v}"${opsi.bentukJenis === v ? ' selected' : ''}>${esc(tr(lb))}</option>`).join('')}
    </select>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.isiBentuk ? ' on' : ''}" data-px-toggle="isiBentuk">${pxIco('i-square')} ${opsi.isiBentuk ? esc(tr('Penuh')) : esc(tr('Garis'))}</button>`);
  }
  if (a === 'normal-kuas') {
    parts.push(NORMAL_8_ARAH.map((n, idx) => {
      const r = n.u32 & 255, g = (n.u32 >>> 8) & 255, b = (n.u32 >>> 16) & 255;
      return `<button type="button" class="px-opt-pill${opsi.normalArahIdx === idx ? ' on' : ''}" data-px-f8-nidx="${idx}" style="box-shadow:inset 0 -2px 0 rgb(${r},${g},${b})">${n.label}</button>`;
    }).join(''));
  }
  if (a === 'dither' || a === 'grad-dither') {
    parts.push(`<select class="px-sel" data-px-dither-pola aria-label="${esc(tr('Pola Dither'))}">
      ${POLA_DITHER.map(pl => `<option value="${pl.id}"${opsi.ditherPola === pl.id ? ' selected' : ''}>${esc(pl.label)}</option>`).join('')}
    </select>`);
    if (a === 'dither') {
      parts.push(`<label class="px-opt-grp"><span>${esc(tr('Densitas'))} <b>${opsi.ditherDensitas}%</b></span>
        <input type="range" data-px-dither-dens min="10" max="90" step="5" value="${opsi.ditherDensitas}"></label>`);
    }
    parts.push(`<button type="button" class="px-opt-pill${opsi.ditherTransparan ? ' on' : ''}" data-px-toggle="ditherTransparan">${esc(tr('Ke Transparan'))}</button>`);
  }
  if (a === 'shading') {
    parts.push(`<div class="px-seg">
      <button type="button" class="${opsi.shadingMode === 'darken' ? 'on' : ''}" data-px-sh-mode="darken">${esc(tr('Bayangan'))}</button>
      <button type="button" class="${opsi.shadingMode === 'lighten' ? 'on' : ''}" data-px-sh-mode="lighten">${esc(tr('Sorotan'))}</button>
    </div>`);
    parts.push(`<label class="px-opt-grp"><span>${esc(tr('Kekuatan'))} <b>${opsi.shadingKekuatan}%</b></span>
      <input type="range" data-px-sh-kek min="5" max="40" value="${opsi.shadingKekuatan}"></label>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.shadingHueShift ? ' on' : ''}" data-px-toggle="shadingHueShift">${pxIco('i-sparkle')} Hue-Shift</button>`);
  }
  if (a === 'stamp') {
    const info = kontrolKanvas?.infoStamp?.();
    parts.push(`<button type="button" class="px-opt-pill on" data-px-buat-stamp>${pxIco('i-plus')} ${esc(tr('Ambil Stamp'))}</button>`);
    parts.push(`<span class="px-opt-note">${info ? `${esc(tr('Stamp aktif'))}: ${esc(info)}` : esc(tr('Seleksi area lalu ketuk Ambil Stamp'))}</span>`);
  }
  if (a === 'teks') {
    parts.push(`<button type="button" class="px-opt-pill on" data-px-modal="teks">${pxIco('i-plus')} ${esc(tr('Ketik Teks Piksel'))}</button>`);
    if (adaFloat) {
      parts.push(`<button type="button" class="px-opt-pill on" data-px-sel-act="komit">${pxIco('i-check2')} ${esc(tr('Tempel Permanen'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="batal">${pxIco('i-x')}</button>`);
    }
  }
  if (a === 'tilemap') {
    parts.push(`<button type="button" class="px-opt-pill on" data-px-modal="tilemap">${pxIco('i-grid-canvas')} ${esc(tr('Tileset'))} (${stTile.tiles.length})</button>`);
    parts.push(`<span class="px-opt-note">${opsi.tileUkuran}×${opsi.tileUkuran}</span>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.tileFlipH ? ' on' : ''}" data-px-toggle="tileFlipH">${esc(tr('Balik H'))}</button>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.tileFlipV ? ' on' : ''}" data-px-toggle="tileFlipV">${esc(tr('Balik V'))}</button>`);
    parts.push(`<button type="button" class="px-opt-pill" data-px-tm-rot>${opsi.tileRot || 0}°</button>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.tileHapusMode ? ' on' : ''}" data-px-toggle="tileHapusMode">${esc(tr('Hapus Sel'))}</button>`);
  }
  if (a === 'persegi' || a === 'elips' || a === 'poligon') {
    parts.push(`<button type="button" class="px-opt-pill${opsi.isiBentuk ? ' on' : ''}" data-px-toggle="isiBentuk">${pxIco('i-square')} ${opsi.isiBentuk ? esc(tr('Penuh')) : esc(tr('Garis'))}</button>`);
  }
  if (a === 'poligon') {
    parts.push(`<button type="button" class="px-opt-pill on" data-px-poly-ok>${pxIco('i-check2')} ${esc(tr('Selesai'))}</button>
      <button type="button" class="px-opt-pill" data-px-poly-no>${pxIco('i-x')} ${esc(tr('Batal'))}</button>`);
  }
  if (a === 'ember' || a === 'sel-wand') {
    parts.push(`<button type="button" class="px-opt-pill${opsi.emberGlobal ? ' on' : ''}" data-px-toggle="emberGlobal">${opsi.emberGlobal ? esc(tr('Global')) : esc(tr('Menyambung'))}</button>`);
    if (a === 'ember') {
      parts.push(`<button type="button" class="px-opt-pill${opsi.emberTutupCelah ? ' on' : ''}" data-px-toggle="emberTutupCelah" title="${esc(tr('Tutup celah lineart 1px'))}">${esc(tr('Tutup Celah'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill${opsi.emberFillBehind ? ' on' : ''}" data-px-toggle="emberFillBehind" title="${esc(tr('Isi hanya piksel kosong di belakang'))}">${esc(tr('Di Belakang'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill${opsi.emberPakaiRef ? ' on' : ''}" data-px-toggle="emberPakaiRef" title="${esc(tr('Gunakan Layer bertanda Ref sebagai batas isi'))}">${esc(tr('Layer Ref'))}</button>`);
      parts.push(`<select class="px-sel" data-px-ember-pola aria-label="${esc(tr('Pola Isi'))}">
        ${POLA_FILL.map(pl => `<option value="${pl.id}"${opsi.emberPola === pl.id ? ' selected' : ''}>${esc(tr(pl.nama))}</option>`).join('')}
      </select>`);
    }
    parts.push(`<label class="px-opt-grp"><span>${esc(tr('Toleransi'))} <b>${opsi.toleransi}</b></span>
      <input type="range" data-px-tol min="0" max="64" value="${opsi.toleransi}"></label>`);
  }
  if (ALAT_SELEKSI_SET.has(a)) {
    parts.push(`<div class="px-seg">
      <button type="button" class="${opsi.modeSeleksi === 'ganti' ? 'on' : ''}" data-px-selmode="ganti">${esc(tr('Baru'))}</button>
      <button type="button" class="${opsi.modeSeleksi === 'tambah' ? 'on' : ''}" data-px-selmode="tambah">+${esc(tr('Tambah'))}</button>
      <button type="button" class="${opsi.modeSeleksi === 'kurang' ? 'on' : ''}" data-px-selmode="kurang">−${esc(tr('Kurang'))}</button>
    </div>`);
  }

  /* Aksi cepat Seleksi & Clipboard kapan pun alat seleksi dipilih atau seleksi aktif */
  if (ALAT_SELEKSI_SET.has(a) || adaSel) {
    if (adaFloat) {
      parts.push(`<button type="button" class="px-opt-pill on" data-px-sel-act="komit">${pxIco('i-check2')} ${esc(tr('Tempel Permanen'))}</button>`);
    }
    parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="semua">${esc(tr('Semua'))}</button>`);
    if (adaSel) {
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="inversi">${esc(tr('Inversi'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="salin">${pxIco('i-copy')} ${esc(tr('Salin'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="potong">${esc(tr('Potong'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="hapus">${pxIco('i-trash')}</button>`);
      parts.push(`<button type="button" class="px-opt-pill" data-px-buat-stamp title="${esc(tr('Jadikan seleksi sebagai Kuas Stamp'))}">${esc(tr('→ Stamp'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="pangkas" title="${esc(tr('Pangkas kanvas ke seleksi'))}">${esc(tr('Pangkas'))}</button>`);
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="batal">${pxIco('i-x')}</button>`);
    }
    if (kontrolKanvas?.adaClipboard?.()) {
      parts.push(`<button type="button" class="px-opt-pill" data-px-sel-act="tempel">${esc(tr('Tempel'))}</button>`);
    }
  }
  return parts.join('');
}

function renderDockIsiHtml() {
  if (!proyekAktif) return '';
  const jmlLayer = proyekAktif.layer?.length || 1;
  return `
    <div class="px-dock-tabs">
      <button type="button" class="px-dock-tab${tabDockAktif === 'palet' ? ' on' : ''}" data-px-dock-tab="palet">${pxIco('i-palette')} ${esc(tr('Warna'))}</button>
      <button type="button" class="px-dock-tab${tabDockAktif === 'layer' ? ' on' : ''}" data-px-dock-tab="layer">${pxIco('i-grid-canvas')} ${esc(tr('Layer'))} <span class="px-dock-cnt">${jmlLayer}</span></button>
      <button type="button" class="px-ib px-pal-close" data-px-tutup-pal aria-label="${esc(tr('Tutup'))}">${pxIco('i-x')}</button>
    </div>
    <div class="px-dock-body">
      ${tabDockAktif === 'layer'
        ? renderIsiLayer(proyekAktif)
        : renderIsiPalet({
            proyek: proyekAktif,
            warnaPrimer: opsi.warnaPrimer,
            warnaSekunder: opsi.warnaSekunder,
            riwayatWarna: opsi.riwayatWarna,
          })}
    </div>`;
}

function renderWorkspaceHtml() {
  const p = proyekAktif;
  const subLabel = opsi.subGrid === 0 ? 'Off' : `${opsi.subGrid}×${opsi.subGrid}`;
  const tampilanOn = opsi.simetri !== 'off' || opsi.tiledMode || opsi.isoGrid || !!refImgCache;
  const finishOn = opsi.cekGrayscale || opsi.cekSiluet || opsi.cekCleanUp;
  const gamedevOn = opsi.liveLightAktif || opsi.guideThirds || opsi.guideGolden || opsi.guideAnatomi || opsi.guideSafe || opsi.guidePersp > 0;
  const proOn = opsi.shakeAmp > 0 || opsi.tampilPivotHitbox || (opsi.butaWarna && opsi.butaWarna !== 'off');
  const f11On = !!opsi.cycleAktif;
  return `<div class="px-ws${panelPaletMobileBuka ? ' pal-open' : ''}">
    <!-- Top Bar Studio (dikelompokkan rapi ala studio pro: File · History · Suites · View · CTA) -->
    <div class="px-top">
      <button type="button" class="px-ib" data-px-ke-galeri title="${esc(tr('Daftar proyek'))}">${pxIco('i-back')}</button>
      <input type="text" class="px-nama-in" id="px-nama" value="${esc(p.nama)}" maxlength="48" aria-label="${esc(tr('Nama proyek'))}">
      <button type="button" class="px-dim-badge" id="px-dim-badge" data-px-modal="kanvas" title="${esc(tr('Ubah ukuran atau pangkas kanvas'))}">${p.lebar}×${p.tinggi}</button>
      <span class="px-top-sep" aria-hidden="true"></span>
      <button type="button" class="px-ib" data-px-undo id="px-undo" ${riwayat.bisaUndo() ? '' : 'disabled'} title="${esc(tr('Urungkan'))} (Ctrl+Z)">${pxIco('i-undo')}</button>
      <button type="button" class="px-ib" data-px-redo id="px-redo" ${riwayat.bisaRedo() ? '' : 'disabled'} title="${esc(tr('Ulangi'))} (Ctrl+Y)">${pxIco('i-redo')}</button>
      <button type="button" class="px-ib${opsi.timelineBuka ? ' on' : ''}" data-px-toggle-tl title="${esc(tr('Timeline Animasi & Onion Skinning'))}">
        ${pxIco('i-play')}<span class="px-tl-cnt" id="px-tl-btn-cnt">${p.frame.length > 1 ? `${(p.frameAktif || 0) + 1}/${p.frame.length}` : ''}</span>
      </button>
      <div class="px-sp"></div>
      <div class="px-top-suite" aria-label="${esc(tr('Suite Alat Pro'))}">
        <button type="button" class="px-ib${tampilanOn ? ' on' : ''}" data-px-modal="tampilan" title="${esc(tr('Simetri, Tiled 3×3, Grid Isometrik, & Referensi'))}">${pxIco('i-grid-canvas')}</button>
        <button type="button" class="px-ib" data-px-modal="remap" title="${esc(tr('Palette Remap, Indexed Color & Quantize'))}">${pxIco('i-palette')}</button>
        <button type="button" class="px-ib${finishOn ? ' on' : ''}" data-px-modal="finishing" title="${esc(tr('Finishing & Color Mastering'))}">${pxIco('i-sun')}</button>
        <button type="button" class="px-ib${gamedevOn ? ' on' : ''}" data-px-modal="gamedev" title="${esc(tr('Game-Dev & Smart Assistive'))}">${pxIco('i-bulb')}</button>
        <button type="button" class="px-ib${proOn ? ' on' : ''}" data-px-modal="pro" title="${esc(tr('Pro Pipeline & Ekosistem Hara'))}">${pxIco('i-bolt')}</button>
        <button type="button" class="px-ib${f11On ? ' on' : ''}" data-px-modal="f11" title="${esc(tr('Motion & Magic'))}">${pxIco('i-flame')}</button>
        <button type="button" class="px-ib${proyekAktif?.indeks?.aktif ? ' on' : ''}" data-px-modal="f12" title="${esc(tr('Pro Rig & Live Engine'))}">${pxIco('i-anchor')}</button>
        <button type="button" class="px-ib${opsi.tampilInspector ? ' on' : ''}" data-px-modal="f13" title="${esc(tr('Texture, World & AI'))}">${pxIco('i-globe')}</button>
        <button type="button" class="px-ib" data-px-modal="efek" title="${esc(tr('Efek 1-Ketuk: Auto-Outline, Drop Shadow, HSB, Invert'))}">${pxIco('i-sparkle')}</button>
        <button type="button" class="px-ib" data-px-modal="transform" title="${esc(tr('Transformasi: Balik, Putar 90°, RotSprite, Skala'))}">${pxIco('i-flip')}</button>
        <button type="button" class="px-ib" data-px-modal="pixelate" title="${esc(tr('Impor & Pixelate Foto menjadi Pixel Art'))}">${pxIco('i-img')}</button>
      </div>
      <span class="px-top-sep" aria-hidden="true"></span>
      <button type="button" class="px-ib" data-px-soundtrack title="${esc(tr('Putar / Jeda Soundtrack Musik Hara'))}">${pxIco('i-music')}</button>
      <button type="button" class="px-ib${opsi.modePresisi ? ' on' : ''}" data-px-toggle="modePresisi" title="${esc(tr('Mode Kursor Presisi + Loupe (HP)'))}">${pxIco('i-target')}</button>
      <button type="button" class="px-ib${opsi.tampilGrid ? ' on' : ''}" data-px-toggle="tampilGrid" title="${esc(tr('Grid piksel'))}">${pxIco('i-hash')}</button>
      <button type="button" class="px-ib${opsi.subGrid ? ' on' : ''}" data-px-subgrid title="${esc(tr('Sub-grid tile'))}">${subLabel}</button>
      <button type="button" class="px-ib${opsi.tampilMini ? ' on' : ''}" data-px-toggle="tampilMini" title="${esc(tr('Mini Live Preview'))}">${pxIco('i-eye')}</button>
      <button type="button" class="px-ib" data-px-fit title="${esc(tr('Sesuaikan layar (0)'))}">${pxIco('i-zen')}</button>
      <button type="button" class="px-btn-exp" data-px-modal="ekspor">${pxIco('i-dl')} ${esc(tr('Ekspor'))}</button>
    </div>

    <!-- Bar Opsi Alat Kontekstual -->
    <div class="px-optbar" id="px-optbar">${renderOpsiAlatHtml()}</div>

    <!-- Area Tengah: Rail Alat + Kanvas 60 FPS + Dock Palet & Layer -->
    <div class="px-body">
      <aside class="px-rail" aria-label="${esc(tr('Alat gambar'))}">
        <button type="button" class="px-rail-col" data-px-buka-dock="palet" title="${esc(tr('Warna & Palet'))}">
          <span class="px-rc-pri" id="px-rc-pri" style="background:${u32KeHex(opsi.warnaPrimer, true)}"></span>
          <span class="px-rc-sec" id="px-rc-sec" style="background:${u32KeHex(opsi.warnaSekunder, true)}"></span>
        </button>
        <button type="button" class="px-tool" data-px-buka-dock="layer" title="${esc(tr('Panel Multi-Layer'))}">
          <svg class="px-ico" viewBox="0 0 24 24"><use href="#i-grid-canvas"/></svg>
        </button>
        <div class="px-rail-sep"></div>
        ${DAFTAR_ALAT.map(a => `<button type="button" class="px-tool${opsi.alat === a.id ? ' on' : ''}" data-px-alat="${a.id}" title="${esc(tr(a.nama))} (${a.key})">
          <svg class="px-ico" viewBox="0 0 24 24">${a.svg}</svg>
          <span class="px-tool-k">${a.key}</span>
        </button>`).join('')}
      </aside>

      <div class="px-stage" id="px-stage">
        <canvas class="px-canvas" id="px-canvas"></canvas>

        <!-- Loupe 7×7 untuk Mode Kursor Presisi HP -->
        <div class="px-loupe" id="px-loupe" hidden>
          <canvas></canvas>
          <span>${esc(tr('Presisi'))}</span>
        </div>

        <!-- Mini Live Preview Mengambang (dengan tombol tutup + aspek rasio akurat) -->
        <div class="px-mini" id="px-mini" ${opsi.tampilMini ? '' : 'hidden'}>
          <button type="button" class="px-mini-x" data-px-toggle="tampilMini" aria-label="${esc(tr('Tutup'))}">${pxIco('i-x')}</button>
          <div class="px-mini-hit" data-px-mini-scale title="${esc(tr('Ketuk untuk ubah skala pratinjau'))}">
            <canvas></canvas>
            <span id="px-mini-sc">2×</span>
          </div>
        </div>

        <!-- Tombol Jempol Mode Kursor Presisi (HP) -->
        <button type="button" class="px-thumb-draw" id="px-thumb-draw" ${opsi.modePresisi ? '' : 'hidden'}>
          ${pxIco('i-brush')} ${esc(tr('Gambar'))}
        </button>

        <!-- Fase 6 · P6.5: Menu Cepat Ujung Jempol (Quick Thumb Menu) -->
        ${renderMenuCepatJempol(thumbMenuBuka, opsi, riwayat.bisaUndo(), riwayat.bisaRedo())}

        <!-- Fase 13 · P13.2: Floating Split-View 1:1 & Reference Inspector -->
        ${renderInspectorHtml(p, opsi, stF13)}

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

      <div class="px-drawer-bg" data-px-tutup-pal></div>
      <aside class="px-pal" id="px-pal">${renderDockIsiHtml()}</aside>
    </div>

    <!-- Fase 4: Dock Timeline Animasi & Cel Matrix (Collapsible) -->
    <section class="px-tl" id="px-tl" ${opsi.timelineBuka ? '' : 'hidden'}>
      ${opsi.timelineBuka ? renderIsiTimeline(p, opsi, pemutar.sedangPutar()) : ''}
    </section>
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

  /* ── Fase 4: Modal Pengaturan Onion Skinning, FPS Massal, & Frame Tags ── */
  if (modalAktif === 'animasi' && proyekAktif) {
    const p = proyekAktif;
    const maksF = p.frame.length;
    const tags = Array.isArray(p.tags) ? p.tags : [];
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-tag')} ${esc(tr('Onion Skinning & Frame Tags'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>

        <div class="px-f">
          <div class="px-sec-h">
            <span>${esc(tr('Onion Skinning'))}</span>
            <button type="button" class="px-opt-pill${opsi.onionAktif ? ' on' : ''}" data-px-toggle="onionAktif">${opsi.onionAktif ? esc(tr('Aktif')) : esc(tr('Mati'))}</button>
          </div>
          <label class="px-sl-row"><span>${esc(tr('Sebelum (Merah)'))}</span><input type="range" id="px-on-seb" min="0" max="3" value="${opsi.onionSebelum}"><b id="px-on-seb-v">${opsi.onionSebelum}</b></label>
          <label class="px-sl-row"><span>${esc(tr('Sesudah (Biru)'))}</span><input type="range" id="px-on-ses" min="0" max="3" value="${opsi.onionSesudah}"><b id="px-on-ses-v">${opsi.onionSesudah}</b></label>
          <label class="px-sl-row"><span>${esc(tr('Opasitas'))}</span><input type="range" id="px-on-op" min="10" max="75" value="${opsi.onionOpasitas}"><b id="px-on-op-v">${opsi.onionOpasitas}%</b></label>
          <div class="px-tr-grid" style="margin-top:4px">
            <button type="button" class="px-opt-pill${opsi.onionDiAtas ? ' on' : ''}" data-px-toggle="onionDiAtas">${opsi.onionDiAtas ? esc(tr('Di Atas')) : esc(tr('Di Bawah'))}</button>
            <button type="button" class="px-opt-pill${opsi.onionLoop ? ' on' : ''}" data-px-toggle="onionLoop">${esc(tr('Loop Ujung'))}</button>
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('Atur FPS Semua Frame'))}</label>
          <div class="px-tr-grid-3">
            ${[6, 8, 10, 12, 16, 24].map(fps => `<button type="button" class="px-opt-pill" data-px-set-fps="${fps}">${fps} FPS</button>`).join('')}
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('Frame Tags (idle, walk, attack)'))}</label>
          ${tags.length ? `<div class="px-tag-list">
            ${tags.map(tg => `<div class="px-tag-item">
              <span class="px-tl-tag-dot" style="background:${esc(tg.warna)}"></span>
              <b>${esc(tg.nama)}</b>
              <span>F${tg.dari + 1}–F${tg.ke + 1}</span>
              <button type="button" class="px-ib-xs danger" data-px-tag-hapus="${esc(tg.id)}">${pxIco('i-trash')}</button>
            </div>`).join('')}
          </div>` : `<span class="px-opt-note">${esc(tr('Belum ada Frame Tag'))}</span>`}
          <div class="px-f-2" style="margin-top:6px">
            <input type="text" class="px-in" id="px-tag-nama" placeholder="idle / walk / attack" maxlength="24">
            <div class="px-tr-row">
              <input type="number" class="px-in" id="px-tag-dari" min="1" max="${maksF}" value="1" style="width:62px" aria-label="${esc(tr('Dari frame'))}">
              <span>–</span>
              <input type="number" class="px-in" id="px-tag-ke" min="1" max="${maksF}" value="${maksF}" style="width:62px" aria-label="${esc(tr('Sampai frame'))}">
            </div>
          </div>
          <div class="px-tr-row" style="margin-top:6px">
            <div class="px-tag-cols">
              ${WARNA_TAG.map(w => `<button type="button" class="px-tag-col${warnaTagPilihan === w ? ' on' : ''}" data-px-tag-col="${w}" style="background:${w}" aria-label="${w}"></button>`).join('')}
            </div>
            <button type="button" class="px-btn-pri" data-px-tag-tambah style="margin-left:auto">${pxIco('i-plus')} ${esc(tr('Tambah Tag'))}</button>
          </div>
        </div>

        <div class="px-modal-foot">
          <button type="button" class="px-btn-pri" data-px-modal-tutup>${esc(tr('Selesai'))}</button>
        </div>
      </div>
    </div>`;
  }

  /* ── Fase 3: Modal Simetri Real-Time, Tiled 3×3, Grid Isometrik & Gambar Referensi ── */
  if (modalAktif === 'tampilan' && proyekAktif) {
    const p = proyekAktif;
    const sx = Number.isFinite(opsi.simetriX) ? opsi.simetriX : p.lebar / 2;
    const sy = Number.isFinite(opsi.simetriY) ? opsi.simetriY : p.tinggi / 2;
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-grid-canvas')} ${esc(tr('Simetri & Mode Kanvas'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>

        <div class="px-f">
          <label>${esc(tr('Simetri Real-Time'))}</label>
          <div class="px-tr-grid-3">
            ${MODE_SIMETRI.map(m => `<button type="button" class="px-opt-pill${opsi.simetri === m.id ? ' on' : ''}" data-px-sim="${m.id}">${esc(tr(m.label))}</button>`).join('')}
          </div>
        </div>

        <div class="px-f">
          <div class="px-sec-h">
            <span>${esc(tr('Sumbu Simetri'))} (<b id="px-sim-xy">${sx}, ${sy}</b>)</span>
            <button type="button" class="px-mini-link" data-px-sim-reset>${esc(tr('Tengah Kanvas'))}</button>
          </div>
          <div class="px-f-2">
            <label class="px-sl-row"><span>X</span><input type="range" id="px-sim-x" min="1" max="${p.lebar - 1}" step="0.5" value="${sx}"></label>
            <label class="px-sl-row"><span>Y</span><input type="range" id="px-sim-y" min="1" max="${p.tinggi - 1}" step="0.5" value="${sy}"></label>
          </div>
          ${opsi.simetri === 'radial' ? `<label class="px-sl-row"><span>${esc(tr('Segmen'))}</span><input type="range" id="px-sim-seg" min="3" max="12" value="${opsi.simetriSegmen}"><b id="px-sim-seg-v">${opsi.simetriSegmen}</b></label>` : ''}
        </div>

        <div class="px-f">
          <label>${esc(tr('Pola & Grid Panduan'))}</label>
          <div class="px-tr-grid">
            <button type="button" class="px-opt-pill${opsi.tiledMode ? ' on' : ''}" data-px-toggle="tiledMode">${pxIco('i-grid-canvas')} ${esc(tr('Tiled Mode 3×3'))}</button>
            <button type="button" class="px-opt-pill${opsi.isoGrid ? ' on' : ''}" data-px-toggle="isoGrid">${pxIco('i-hash')} ${esc(tr('Grid Isometrik'))}</button>
            <button type="button" class="px-opt-pill${opsi.tampilGrid ? ' on' : ''}" data-px-toggle="tampilGrid">${pxIco('i-hash')} ${esc(tr('Grid Piksel'))}</button>
            <button type="button" class="px-opt-pill${opsi.tampilMini ? ' on' : ''}" data-px-toggle="tampilMini">${pxIco('i-eye')} ${esc(tr('Mini Preview'))}</button>
            <button type="button" class="px-opt-pill${opsi.cekGrayscale ? ' on' : ''}" data-px-toggle="cekGrayscale">${esc(tr('Grayscale Value-Check'))}</button>
            <button type="button" class="px-opt-pill${opsi.cekSiluet ? ' on' : ''}" data-px-toggle="cekSiluet">${esc(tr('Uji Siluet'))}</button>
            <button type="button" class="px-opt-pill${opsi.cekCleanUp ? ' on' : ''}" data-px-toggle="cekCleanUp">${esc(tr('Overlay Diagnostik'))}</button>
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('Gambar Referensi (Overlay Offline)'))}</label>
          <div class="px-tr-row">
            <label class="px-btn-sec" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px">
              ${pxIco('i-dl')} ${esc(tr('Pilih Gambar'))}
              <input type="file" accept="image/*" data-px-ref-file hidden>
            </label>
            ${refImgCache ? `
              <button type="button" class="px-opt-pill${opsi.refTampil ? ' on' : ''}" data-px-toggle="refTampil">${esc(tr('Tampil'))}</button>
              <button type="button" class="px-opt-pill${opsi.refDiAtas ? ' on' : ''}" data-px-toggle="refDiAtas">${opsi.refDiAtas ? esc(tr('Di Atas')) : esc(tr('Di Bawah'))}</button>
              <button type="button" class="px-ib-xs danger" data-px-ref-hapus title="${esc(tr('Hapus referensi'))}">${pxIco('i-trash')}</button>
            ` : `<span class="px-opt-note">${esc(tr('Belum ada gambar referensi'))}</span>`}
          </div>
          ${refImgCache ? `<label class="px-sl-row" style="margin-top:6px"><span>${esc(tr('Opasitas'))}</span><input type="range" id="px-ref-op" min="10" max="90" value="${opsi.refOpacity}"><b id="px-ref-op-v">${opsi.refOpacity}%</b></label>` : ''}
        </div>

        <div class="px-modal-foot">
          <button type="button" class="px-btn-pri" data-px-modal-tutup>${esc(tr('Selesai'))}</button>
        </div>
      </div>
    </div>`;
  }

  /* ── Fase 3: Modal Efek 1-Ketuk (Auto-Outline, Drop Shadow, Color Swap, HSB, Invert, Desaturate) ── */
  if (modalAktif === 'efek' && proyekAktif) {
    const scope = kontrolKanvas?.adaSeleksi?.() ? tr('Area Seleksi') : tr('Layer Aktif');
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-sparkle')} ${esc(tr('Efek Piksel 1-Ketuk'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>
        <div class="px-tr-sub">${esc(tr('Target'))}: <b>${esc(scope)}</b> · ${esc(tr('Garis memakai Warna Primer'))}</div>

        <div class="px-f">
          <label>${esc(tr('Auto-Outline'))}</label>
          <div class="px-tr-grid">
            <button type="button" class="px-opt-pill" data-px-efek="outline:4:luar">${esc(tr('Luar 4-Arah'))}</button>
            <button type="button" class="px-opt-pill" data-px-efek="outline:8:luar">${esc(tr('Luar 8-Arah'))}</button>
            <button type="button" class="px-opt-pill" data-px-efek="outline:4:dalam">${esc(tr('Dalam 4-Arah'))}</button>
            <button type="button" class="px-opt-pill" data-px-efek="outline:8:dalam">${esc(tr('Dalam 8-Arah'))}</button>
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('Drop Shadow'))} (X:<b id="px-shx-v">2</b> Y:<b id="px-shy-v">2</b>)</label>
          <div class="px-tr-row">
            <input type="range" id="px-sh-dx" min="-6" max="6" value="2" style="flex:1;accent-color:var(--px-acc)">
            <input type="range" id="px-sh-dy" min="-6" max="6" value="2" style="flex:1;accent-color:var(--px-acc)">
            <button type="button" class="px-btn-sec" data-px-efek-shadow>${esc(tr('Terapkan'))}</button>
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('Hue / Saturasi / Kecerahan (HSB)'))}</label>
          <label class="px-sl-row"><span>H</span><input type="range" id="px-hsb-h" min="-180" max="180" value="0"><b id="px-hsb-hv">0°</b></label>
          <label class="px-sl-row"><span>S</span><input type="range" id="px-hsb-s" min="-100" max="100" value="0"><b id="px-hsb-sv">0%</b></label>
          <label class="px-sl-row"><span>B</span><input type="range" id="px-hsb-b" min="-100" max="100" value="0"><b id="px-hsb-bv">0%</b></label>
          <button type="button" class="px-btn-pri" data-px-efek-hsb style="margin-top:4px;justify-content:center">${esc(tr('Terapkan HSB'))}</button>
        </div>

        <div class="px-f">
          <label>${esc(tr('Aksi Warna Instan'))}</label>
          <div class="px-tr-grid-3">
            <button type="button" class="px-opt-pill" data-px-efek="swap">${esc(tr('Tukar Warna'))}</button>
            <button type="button" class="px-opt-pill" data-px-efek="invert">${esc(tr('Inversi Warna'))}</button>
            <button type="button" class="px-opt-pill" data-px-efek="desaturate">${esc(tr('Desaturate'))}</button>
          </div>
        </div>

        <div class="px-modal-foot">
          <button type="button" class="px-btn-sec" data-px-modal="finishing">${pxIco('i-sun')} ${esc(tr('Finishing Pro'))}</button>
          <button type="button" class="px-btn-pri" data-px-modal-tutup>${esc(tr('Selesai'))}</button>
        </div>
      </div>
    </div>`;
  }

  if (modalAktif === 'transform' && proyekAktif) {
    const scope = kontrolKanvas?.adaSeleksi?.() ? tr('Area Seleksi') : tr('Layer Aktif');
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-flip')} ${esc(tr('Transformasi Piksel Tajam'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>
        <div class="px-tr-sub">${esc(tr('Target'))}: <b>${esc(scope)}</b> · ${esc(tr('100% bebas blur'))}</div>

        <div class="px-f">
          <label>${esc(tr('Balik & Putar Cepat'))}</label>
          <div class="px-tr-grid">
            <button type="button" class="px-opt-pill" data-px-tr="balik-h">${pxIco('i-flip')} ${esc(tr('Balik H'))}</button>
            <button type="button" class="px-opt-pill" data-px-tr="balik-v">${pxIco('i-flip')} ${esc(tr('Balik V'))}</button>
            <button type="button" class="px-opt-pill" data-px-tr="putar-ccw">${pxIco('i-undo')} -90°</button>
            <button type="button" class="px-opt-pill" data-px-tr="putar-cw">${pxIco('i-redo')} +90°</button>
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('RotSprite Sudut Bebas'))} (<b id="px-rot-val">15°</b>)</label>
          <div class="px-tr-row">
            <input type="range" id="px-rot-deg" min="-180" max="180" value="15" style="flex:1;accent-color:var(--px-acc)">
            <button type="button" class="px-btn-pri" data-px-tr-rot>${esc(tr('Putar'))}</button>
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('Skala Nearest-Neighbor'))} (<b id="px-scl-val">100%</b>)</label>
          <div class="px-tr-row">
            <input type="range" id="px-scl-pct" min="25" max="300" step="25" value="100" style="flex:1;accent-color:var(--px-acc)">
            <button type="button" class="px-btn-sec" data-px-tr-skala>${esc(tr('Terapkan'))}</button>
          </div>
        </div>

        <div class="px-f">
          <label>${esc(tr('Geser Presisi (Nudge 1px)'))}</label>
          <div class="px-tr-grid">
            <button type="button" class="px-opt-pill" data-px-nudge="-1,0">← 1px</button>
            <button type="button" class="px-opt-pill" data-px-nudge="1,0">→ 1px</button>
            <button type="button" class="px-opt-pill" data-px-nudge="0,-1">↑ 1px</button>
            <button type="button" class="px-opt-pill" data-px-nudge="0,1">↓ 1px</button>
          </div>
        </div>

        <div class="px-modal-foot">
          <button type="button" class="px-btn-pri" data-px-modal-tutup>${esc(tr('Selesai'))}</button>
        </div>
      </div>
    </div>`;
  }

  if (modalAktif === 'kanvas' && proyekAktif) {
    const p = proyekAktif;
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-zen')} ${esc(tr('Ukuran & Pangkas Kanvas'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>
        <div class="px-f-2">
          <div class="px-f"><label>${esc(tr('Lebar (px)'))}</label><input type="number" class="px-in" id="px-cv-w" min="4" max="512" value="${p.lebar}"></div>
          <div class="px-f"><label>${esc(tr('Tinggi (px)'))}</label><input type="number" class="px-in" id="px-cv-h" min="4" max="512" value="${p.tinggi}"></div>
        </div>
        <div class="px-f">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
            <input type="checkbox" id="px-cv-skala">
            <span>${esc(tr('Skalakan isi gambar (Nearest-Neighbor, bukan potong)'))}</span>
          </label>
        </div>
        <div class="px-f">
          <label>${esc(tr('Titik Jangkar Kanvas'))}</label>
          <div class="px-anchor-grid">
            ${JANGKAR_GRID.map(j => `<button type="button" class="px-anchor-btn${jangkarKanvas === j ? ' on' : ''}" data-px-jangkar="${j}" aria-label="${j}"></button>`).join('')}
          </div>
        </div>
        <div class="px-modal-foot">
          <button type="button" class="px-btn-sec" data-px-cv-trim>${pxIco('i-sparkle')} ${esc(tr('Auto-Trim'))}</button>
          <button type="button" class="px-btn-pri" data-px-cv-ok>${esc(tr('Terapkan Ukuran'))}</button>
        </div>
      </div>
    </div>`;
  }

  /* ── Fase 5: Modal Impor & Pixelate Foto menjadi Pixel Art ── */
  if (modalAktif === 'pixelate') {
    const tw = proyekAktif ? proyekAktif.lebar : pixOpsi.lebar;
    const th = proyekAktif ? proyekAktif.tinggi : pixOpsi.tinggi;
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-img')} ${esc(tr('Impor & Pixelate Foto'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>

        <div class="px-f">
          <div class="px-tr-row">
            <label class="px-btn-pri" style="cursor:pointer">
              ${pxIco('i-img')} ${esc(tr('Pilih Foto'))}
              <input type="file" accept="image/*" data-px-pix-file hidden>
            </label>
            <span class="px-opt-note">${pixSumber ? `${esc(pixSumber.nama)} (${pixSumber.w}×${pixSumber.h})` : esc(tr('Pilih foto untuk dikonversi'))}</span>
          </div>
        </div>

        <div class="px-pix-stage">
          <canvas id="px-pix-prev" width="${tw}" height="${th}"></canvas>
        </div>

        ${!proyekAktif ? `<div class="px-f-2">
          <div class="px-f"><label>${esc(tr('Lebar (px)'))}</label><input type="number" class="px-in" id="px-pix-w" min="8" max="256" value="${pixOpsi.lebar}"></div>
          <div class="px-f"><label>${esc(tr('Tinggi (px)'))}</label><input type="number" class="px-in" id="px-pix-h" min="8" max="256" value="${pixOpsi.tinggi}"></div>
        </div>` : `<div class="px-tr-sub">${esc(tr('Ukuran target'))}: <b>${tw}×${th}px</b> (${esc(tr('akan masuk ke Layer Baru'))})</div>`}

        <div class="px-f-2">
          <div class="px-f">
            <label>${esc(tr('Palet Warna'))}</label>
            <select class="px-in" id="px-pix-pal">
              ${proyekAktif ? `<option value="proyek"${pixOpsi.palet === 'proyek' ? ' selected' : ''}>${esc(tr('Palet Aktif Proyek'))}</option>` : ''}
              <option value="auto8"${pixOpsi.palet === 'auto8' ? ' selected' : ''}>${esc(tr('Otomatis 8 Warna'))}</option>
              <option value="auto16"${pixOpsi.palet === 'auto16' ? ' selected' : ''}>${esc(tr('Otomatis 16 Warna'))}</option>
              <option value="auto32"${pixOpsi.palet === 'auto32' ? ' selected' : ''}>${esc(tr('Otomatis 32 Warna'))}</option>
              ${PALET_KURASI.map(pl => `<option value="${esc(pl.id)}"${pixOpsi.palet === pl.id ? ' selected' : ''}>${esc(pl.nama)}</option>`).join('')}
            </select>
          </div>
          <div class="px-f">
            <label>${esc(tr('Dithering'))}</label>
            <select class="px-in" id="px-pix-dith">
              <option value="none"${pixOpsi.dither === 'none' ? ' selected' : ''}>${esc(tr('Tanpa Dither'))}</option>
              <option value="bayer4"${pixOpsi.dither === 'bayer4' ? ' selected' : ''}>Bayer 4×4</option>
              <option value="floyd"${pixOpsi.dither === 'floyd' ? ' selected' : ''}>Floyd-Steinberg</option>
            </select>
          </div>
        </div>

        <div class="px-f">
          <div class="px-seg" style="width:fit-content">
            <button type="button" class="${pixOpsi.fit === 'contain' ? 'on' : ''}" data-px-pix-fit="contain">${esc(tr('Muat Utuh'))}</button>
            <button type="button" class="${pixOpsi.fit === 'cover' ? 'on' : ''}" data-px-pix-fit="cover">${esc(tr('Penuhi Kanvas'))}</button>
          </div>
        </div>

        <div class="px-f">
          <label class="px-sl-row"><span>${esc(tr('Kontras'))}</span><input type="range" id="px-pix-kon" min="-40" max="60" value="${pixOpsi.kontras}"><b id="px-pix-kon-v">${pixOpsi.kontras}</b></label>
          <label class="px-sl-row"><span>${esc(tr('Saturasi'))}</span><input type="range" id="px-pix-sat" min="-60" max="80" value="${pixOpsi.saturasi}"><b id="px-pix-sat-v">${pixOpsi.saturasi}</b></label>
        </div>

        <div class="px-modal-foot">
          <button type="button" class="px-btn-sec" data-px-modal-tutup>${esc(tr('Batal'))}</button>
          <button type="button" class="px-btn-pri" data-px-pix-ok ${pixSumber ? '' : 'disabled'}>
            ${pxIco('i-check2')} ${esc(proyekAktif ? tr('Sisip ke Layer Baru') : tr('Buat Kanvas Piksel'))}
          </button>
        </div>
      </div>
    </div>`;
  }

  /* ── Fase 5: Modal Ekspor Industri (PNG, GIF Animasi, Sprite Sheet + JSON, ZIP, .harapx + Ekosistem Hara) ── */
  if (modalAktif === 'ekspor' && proyekAktif) {
    const p = proyekAktif;
    const tags = Array.isArray(p.tags) ? p.tags : [];
    const skalaDefault = tabEksporAktif === 'gif' || tabEksporAktif === 'sheet' ? 4 : 8;
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-dl')} ${esc(tr('Ekspor Industri & Ekosistem'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>

        <div class="px-dock-tabs">
          <button type="button" class="px-dock-tab${tabEksporAktif === 'png' ? ' on' : ''}" data-px-exp-tab="png">PNG</button>
          <button type="button" class="px-dock-tab${tabEksporAktif === 'gif' ? ' on' : ''}" data-px-exp-tab="gif">GIF</button>
          <button type="button" class="px-dock-tab${tabEksporAktif === 'sheet' ? ' on' : ''}" data-px-exp-tab="sheet">Sheet</button>
          <button type="button" class="px-dock-tab${tabEksporAktif === 'arsip' ? ' on' : ''}" data-px-exp-tab="arsip">ZIP / .harapx</button>
        </div>

        ${tabEksporAktif !== 'arsip' ? `
          <div class="px-f">
            <label>${esc(tr('Skala perbesaran (tanpa blur)'))}</label>
            <div class="px-quick-row">
              ${[1, 2, 4, 8, 16].map(s => `<button type="button" class="px-opt-pill${s === skalaDefault ? ' on' : ''}" data-px-exp-sc="${s}">${s}× (${p.lebar * s}×${p.tinggi * s})</button>`).join('')}
            </div>
            <input type="hidden" id="px-exp-skala" value="${skalaDefault}">
          </div>
          <div class="px-f">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" id="px-exp-latar">
              <span>${esc(tr('Pakai latar belakang warna solid'))}</span>
              <input type="color" id="px-exp-warna" value="#1a1c2c" style="margin-left:auto">
            </label>
          </div>
        ` : `<input type="hidden" id="px-exp-skala" value="4">`}

        ${tabEksporAktif === 'gif' ? `
          <div class="px-f">
            <label>${esc(tr('Rentang Frame Animasi'))} (${p.frame.length}F)</label>
            <select class="px-in" id="px-gif-tag">
              <option value="">${esc(tr('Semua Frame'))} (1–${p.frame.length})</option>
              ${tags.map(tg => `<option value="${esc(tg.id)}">${esc(tg.nama)} (${tg.dari + 1}–${tg.ke + 1})</option>`).join('')}
            </select>
          </div>
          <div class="px-modal-foot">
            <button type="button" class="px-btn-pri" data-px-unduh-gif>${pxIco('i-dl')} ${esc(tr('Unduh GIF Animasi'))}</button>
          </div>
        ` : ''}

        ${tabEksporAktif === 'sheet' ? `
          <div class="px-f-2">
            <div class="px-f">
              <label>${esc(tr('Tata Letak'))}</label>
              <select class="px-in" id="px-sh-tata">
                <option value="horizontal">${esc(tr('Horizontal (Strip)'))}</option>
                <option value="vertical">${esc(tr('Vertikal'))}</option>
                <option value="grid">${esc(tr('Grid Ringkas'))}</option>
              </select>
            </div>
            <div class="px-f">
              <label>${esc(tr('Jarak / Padding (px)'))}</label>
              <input type="number" class="px-in" id="px-sh-pad" min="0" max="16" value="0">
            </div>
          </div>
          <div class="px-tr-sub">${esc(tr('JSON Atlas kompatibel dengan Godot, Unity, Phaser, & Aseprite.'))}</div>
          <div class="px-modal-foot">
            <button type="button" class="px-btn-sec" data-px-unduh-atlas>${pxIco('i-dl')} JSON</button>
            <button type="button" class="px-btn-pri" data-px-unduh-sheet>${pxIco('i-dl')} ${esc(tr('Unduh PNG + JSON'))}</button>
          </div>
        ` : ''}

        ${tabEksporAktif === 'arsip' ? `
          <div class="px-f">
            <label>${esc(tr('Skala perbesaran (tanpa blur)'))} (ZIP)</label>
            <div class="px-quick-row">
              ${[1, 2, 4, 8].map(s => `<button type="button" class="px-opt-pill${s === 4 ? ' on' : ''}" data-px-exp-sc="${s}">${s}× (${p.lebar * s}×${p.tinggi * s})</button>`).join('')}
            </div>
          </div>
          <div class="px-f">
            <label>${esc(tr('Arsip Frame & Berkas Proyek'))}</label>
            <div class="px-tr-grid">
              <button type="button" class="px-opt-pill" data-px-unduh-zip>${pxIco('i-dl')} ${esc(tr('ZIP Per-Frame'))}</button>
              <button type="button" class="px-opt-pill" data-px-unduh-harapx>${pxIco('i-dl')} ${esc(tr('Proyek .harapx'))}</button>
            </div>
          </div>
          <div class="px-tr-sub">${esc(tr('Berkas .harapx menyimpan seluruh Layer, Blend Mode, Timeline, Linked Cel, & Frame Tags.'))}</div>
        ` : ''}

        ${tabEksporAktif === 'png' ? `
          <div class="px-modal-foot">
            <button type="button" class="px-btn-sec" data-px-unduh-webp>${pxIco('i-dl')} ${esc(tr('Stiker WebP'))}</button>
            <button type="button" class="px-btn-pri" data-px-unduh-png>${pxIco('i-dl')} ${esc(tr('Unduh PNG'))}</button>
          </div>
        ` : ''}

        ${tabEksporAktif === 'gif' ? `
          <div class="px-f" style="margin-top:-4px">
            <button type="button" class="px-btn-sec" data-px-unduh-webm style="width:100%">${pxIco('i-dl')} ${esc(tr('Ekspor Video WebM'))}</button>
          </div>
        ` : ''}

        <div class="px-eco-bar">
          <span>${esc(tr('Ekosistem Hara'))}</span>
          <div class="px-tr-grid">
            <button type="button" class="px-btn-sec" data-px-simpan-catatan>${pxIco('i-note')} ${esc(tr('Sisip ke Catatan'))}</button>
            <button type="button" class="px-btn-sec" data-px-ke-studio-foto>${pxIco('i-foto')} ${esc(tr('Edit di Studio Foto'))}</button>
            <button type="button" class="px-btn-sec" data-px-ke-beranda="atas">${pxIco('i-img')} ${esc(tr('Beranda Atas'))}</button>
            <button type="button" class="px-btn-sec" data-px-ke-beranda="latar">${pxIco('i-img')} ${esc(tr('Beranda Latar'))}</button>
            <button type="button" class="px-btn-sec" data-px-ke-beranda="bawah">${pxIco('i-img')} ${esc(tr('Beranda Bawah'))}</button>
          </div>
        </div>
      </div>
    </div>`;
  }
  if (modalAktif === 'teks' && proyekAktif) {
    return renderModalTeks(stTeks, u32KeHex(opsi.warnaPrimer));
  }
  if (modalAktif === 'tilemap' && proyekAktif) {
    return renderModalTilemap(proyekAktif, opsi, stTile);
  }
  if (modalAktif === 'remap' && proyekAktif) {
    return renderModalRemap(proyekAktif, stRemap);
  }
  if (modalAktif === 'tween' && proyekAktif) {
    return renderModalTween(proyekAktif, stTween);
  }
  if (modalAktif === 'finishing' && proyekAktif) {
    const komp = komposisiFrame(proyekAktif, proyekAktif.frameAktif);
    const mask = kontrolKanvas?.getSeleksiMask?.() || null;
    const hist = stF7.tab === 'warna' && stF7.subWarna === 'levels' ? hitungHistogram(komp, mask) : null;
    if (stF7.tab === 'cleanup' && !stF7.diagCache) {
      stF7.diagCache = deteksiCleanUp(komp, proyekAktif.lebar, proyekAktif.tinggi, { mask });
    }
    return renderModalFinishing(proyekAktif, opsi, stF7, {
      hist,
      diag: stF7.diagCache,
      warnaPrimerHex: u32KeHex(opsi.warnaPrimer),
      warnaSekunderHex: u32KeHex(opsi.warnaSekunder),
      adaSeleksi: !!mask,
    });
  }
  if (modalAktif === 'gamedev' && proyekAktif) {
    return renderModalGameDev(proyekAktif, opsi, stF8);
  }
  if (modalAktif === 'pro' && proyekAktif) {
    if (stF9.snapProyekId !== proyekAktif.id) {
      stF9.snapProyekId = proyekAktif.id;
      snapshotsF9.length = 0;
      snapshotsF9.push(...muatSnapshotsDariLokal(proyekAktif.id));
    }
    const komp = komposisiFrame(proyekAktif, proyekAktif.frameAktif);
    return renderModalPro(proyekAktif, opsi, stF9, {
      audit: auditFrekuensiWarna(komp, proyekAktif.lebar, proyekAktif.tinggi),
      snapshots: snapshotsF9,
      macros: macroRec.daftar(),
      macroStatus: macroRec.status(),
      karakterList: stF9.karListCache,
      musikInfo: stF9.musikInfoCache,
    });
  }
  if (modalAktif === 'cmd') {
    return renderCommandPalettePx(stF9.cmdQuery);
  }
  if (modalAktif === 'f11' && proyekAktif) {
    if (stF11.tlProyekId !== proyekAktif.id) {
      stF11.tlProyekId = proyekAktif.id;
      timelapseRec.muat(proyekAktif.id);
      if (!timelapseRec.getInfo().jumlahLangkah) timelapseRec.rekamProyek(proyekAktif);
      stF11.tlIdx = Math.max(0, timelapseRec.getInfo().jumlahLangkah - 1);
    }
    const komp = komposisiFrame(proyekAktif, proyekAktif.frameAktif);
    return renderModalFase11(proyekAktif, opsi, stF11, {
      tlInfo: timelapseRec.getInfo(),
      warnaKanvas: ekstrakWarnaAktifUntukCycle(komp, 12),
    });
  }
  if (modalAktif === 'f12' && proyekAktif) {
    return renderModalFase12(proyekAktif, opsi, stF12);
  }
  if (modalAktif === 'f13' && proyekAktif) {
    return renderModalFase13(proyekAktif, opsi, stF13);
  }
  return '';
}

function ambilPaletPixelate() {
  if (pixOpsi.palet === 'auto8') return { paletHex: null, jumlahWarna: 8 };
  if (pixOpsi.palet === 'auto16') return { paletHex: null, jumlahWarna: 16 };
  if (pixOpsi.palet === 'auto32') return { paletHex: null, jumlahWarna: 32 };
  if (pixOpsi.palet === 'proyek' && proyekAktif) {
    const kustom = proyekAktif.paletKustom;
    if (Array.isArray(kustom) && kustom.length >= 2) return { paletHex: kustom, jumlahWarna: kustom.length };
    return { paletHex: cariPalet(proyekAktif.paletId).warna, jumlahWarna: 16 };
  }
  const pl = PALET_KURASI.find(x => x.id === pixOpsi.palet);
  return pl ? { paletHex: pl.warna, jumlahWarna: pl.warna.length } : { paletHex: null, jumlahWarna: 16 };
}

function renderPratinjauPixelate() {
  const cv = document.getElementById('px-pix-prev');
  if (!cv || !pixSumber) return;
  const tw = proyekAktif ? proyekAktif.lebar : Math.max(8, Math.min(256, pixOpsi.lebar || 48));
  const th = proyekAktif ? proyekAktif.tinggi : Math.max(8, Math.min(256, pixOpsi.tinggi || 48));
  const { paletHex, jumlahWarna } = ambilPaletPixelate();
  const buf = pixelateRgbaKeBuffer(pixSumber.data, pixSumber.w, pixSumber.h, tw, th, {
    paletHex,
    jumlahWarna,
    dither: pixOpsi.dither,
    fit: pixOpsi.fit,
    kontras: pixOpsi.kontras,
    saturasi: pixOpsi.saturasi,
  });
  cv.width = tw;
  cv.height = th;
  const maxW = 340, maxH = 148;
  const ratio = Math.min(maxW / tw, maxH / th);
  cv.style.width = `${Math.max(16, Math.round(tw * ratio))}px`;
  cv.style.height = `${Math.max(16, Math.round(th * ratio))}px`;
  const c = cv.getContext('2d');
  const id = c.createImageData(tw, th);
  new Uint32Array(id.data.buffer).set(buf);
  c.putImageData(id, 0, 0);
}

function segarkanDockDom() {
  const pal = document.getElementById('px-pal');
  if (!pal || !proyekAktif) return;
  pal.innerHTML = renderDockIsiHtml();
  const pri = document.getElementById('px-rc-pri');
  const sec = document.getElementById('px-rc-sec');
  if (pri) pri.style.background = u32KeHex(opsi.warnaPrimer, true);
  if (sec) sec.style.background = u32KeHex(opsi.warnaSekunder, true);
}

function segarkanOptBar() {
  const ob = document.getElementById('px-optbar');
  if (ob) ob.innerHTML = renderOpsiAlatHtml();
}

function renderPratinjauTeks() {
  const cv = document.getElementById('px-txt-prev');
  if (!cv) return;
  const frag = renderTeksDariHex(stTeks.teks || 'HARA', {
    font: stTeks.font,
    warnaU32: opsi.warnaPrimer,
    skala: stTeks.skala,
    jarakHuruf: stTeks.jarakHuruf,
    jarakBaris: stTeks.jarakBaris,
    rata: stTeks.rata,
    outline: stTeks.outline,
    outlineHex: stTeks.outlineHex,
    bayangan: stTeks.bayangan,
  });
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  const src = document.createElement('canvas');
  src.width = frag.w;
  src.height = frag.h;
  const sctx = src.getContext('2d');
  const img = sctx.createImageData(frag.w, frag.h);
  new Uint32Array(img.data.buffer).set(frag.data);
  sctx.putImageData(img, 0, 0);
  const sc = Math.max(1, Math.min(Math.floor((cv.width - 12) / frag.w), Math.floor((cv.height - 12) / frag.h)));
  const dw = frag.w * sc;
  const dh = frag.h * sc;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, Math.floor((cv.width - dw) / 2), Math.floor((cv.height - dh) / 2), dw, dh);
}

function segarkanMenuJempolDom() {
  const el = document.getElementById('px-thumb-wrap');
  if (!el || !proyekAktif) return;
  el.outerHTML = renderMenuCepatJempol(thumbMenuBuka, opsi, riwayat.bisaUndo(), riwayat.bisaRedo());
}

function segarkanTombolRiwayat() {
  const u = document.getElementById('px-undo');
  const r = document.getElementById('px-redo');
  if (u) u.disabled = !riwayat.bisaUndo();
  if (r) r.disabled = !riwayat.bisaRedo();
  segarkanMenuJempolDom();
}

function ambilPaletProyekU32() {
  if (!proyekAktif) return new Uint32Array(0);
  const src = Array.isArray(proyekAktif.paletKustom) && proyekAktif.paletKustom.length >= 2
    ? proyekAktif.paletKustom
    : (cariPalet(proyekAktif.paletId)?.warna || []);
  return new Uint32Array(src.map(h => hexKeU32(h)));
}

function buatOperasiF7(aksi) {
  const c1 = stF7.warnaFxHex ? hexKeU32(stF7.warnaFxHex) : opsi.warnaPrimer;
  const c2 = stF7.warnaFx2Hex ? hexKeU32(stF7.warnaFx2Hex) : opsi.warnaSekunder;
  const kek = Math.max(0.15, Math.min(1, (stF7.kekuatan || 55) / 100));
  const rad = Math.max(1, Math.min(5, Math.round(stF7.radius) || 2));
  const kunci = !!stF7.kunciPalet;
  const tanpaLock = aksi === 'lock-pal' || aksi === 'fix-doubles' || aksi === 'fix-orphans';

  return (buf, w, h, { mask = null } = {}) => {
    let ch = 0;
    if (aksi === 'aa') ch = efekAutoAA(buf, w, h, { intensitas: stF7.aaLevel, jagaSiluet: stF7.aaJagaSiluet, mask });
    else if (aksi === 'selout') ch = efekSelOut(buf, w, h, { sudutDerajat: stF7.sudut, kekuatan: kek, mask });
    else if (aksi === 'rim') ch = efekRimLight(buf, w, h, c1, { sudutDerajat: stF7.sudut, kekuatan: kek, mask });
    else if (aksi === 'double-out') ch = efekDoubleOutline(buf, w, h, c1, c2, { arah: 4, mask });
    else if (aksi === 'inline') ch = efekInlineHighlight(buf, w, h, c1, { kekuatan: kek, mask });
    else if (aksi === 'bevel-up') ch = efekBevelEmboss(buf, w, h, { sudutDerajat: stF7.sudut, terbenam: false, kekuatan: kek, ketebalan: Math.min(4, rad), mask });
    else if (aksi === 'bevel-down') ch = efekBevelEmboss(buf, w, h, { sudutDerajat: stF7.sudut, terbenam: true, kekuatan: kek, ketebalan: Math.min(4, rad), mask });
    else if (aksi === 'inner-glow') ch = efekInnerGlowShadow(buf, w, h, c1, { radius: rad, mode: 'glow', kekuatan: kek, mask });
    else if (aksi === 'inner-shadow') ch = efekInnerGlowShadow(buf, w, h, c2, { radius: rad, mode: 'shadow', kekuatan: kek, mask });
    else if (aksi === 'levels') ch = efekLevels(buf, {
      channel: stF7.lvlCh, inBlack: stF7.lvlInBlack, gamma: stF7.lvlGamma, inWhite: stF7.lvlInWhite,
      outBlack: stF7.lvlOutBlack, outWhite: stF7.lvlOutWhite, mask,
    });
    else if (aksi === 'curves') ch = efekCurves(buf, stF7.kurvaTitik, { mask });
    else if (aksi === 'balance') ch = efekColorBalance(buf, {
      shadow: { r: stF7.balShR, g: 0, b: stF7.balShB },
      mid: { r: stF7.balMidR, g: stF7.balMidG, b: 0 },
      highlight: { r: stF7.balHiR, g: 0, b: stF7.balHiB },
      mask,
    });
    else if (aksi === 'gradmap') {
      const gm = PRESET_GRADIENT_MAP.find(x => x.id === stF7.gradMapId) || PRESET_GRADIENT_MAP[0];
      ch = efekGradientMap(buf, w, h, gm.stops, { dither: stF7.gradMapDither, mask });
    }
    else if (aksi === 'bloom') ch = efekPixelBloom(buf, w, h, { ambang: stF7.bloomThr, radius: rad, intensitas: kek, mask });
    else if (aksi === 'chromatic') ch = efekChromaticAberration(buf, w, h, { dx: stF7.caDx, dy: 0, mask });
    else if (aksi === 'vignette') ch = efekVignette(buf, w, h, { dither: stF7.vigDither, kekuatan: kek, mask });
    else if (aksi === 'posterize') ch = efekPosterize(buf, stF7.postLevel, { mask });
    else if (aksi === 'threshold') ch = efekThreshold(buf, w, h, stF7.thrVal, { dither: stF7.gradMapDither, mask });
    else if (aksi === 'sharpen') ch = efekSharpen(buf, w, h, { kekuatan: kek, mask });
    else if (aksi === 'lock-pal') {
      const palU32 = ambilPaletProyekU32();
      ch = palU32.length ? kunciBufferKePalet(buf, palU32, { mask }) : 0;
    }
    else if (aksi === 'fix-doubles') ch = perbaikiDoubles(buf, w, h, { mask });
    else if (aksi === 'fix-orphans') ch = perbaikiOrphans(buf, w, h, { mask });

    if (kunci && !tanpaLock && ch > 0) {
      const palU32 = ambilPaletProyekU32();
      if (palU32.length) kunciBufferKePalet(buf, palU32, { mask });
    }
    return ch;
  };
}

function aksiPratinjauAktifF7() {
  if (stF7.tab === 'finishing') return stF7.prevFin || 'aa';
  if (stF7.tab === 'warna') {
    if (stF7.subWarna === 'levels') return 'levels';
    if (stF7.subWarna === 'curves') return 'curves';
    if (stF7.subWarna === 'balance') return 'balance';
    if (stF7.subWarna === 'gradmap') return 'gradmap';
  }
  return null;
}

function renderPratinjauF7() {
  const cv = document.getElementById('px-f7-prev');
  if (!cv || !proyekAktif) return;
  const p = proyekAktif;
  const w = p.lebar, h = p.tinggi;
  const { buf } = ambilCelAktif(p);
  const kerja = buf.slice();
  const mask = kontrolKanvas?.getSeleksiMask?.() || null;
  const aksi = stF7.tampilAsli ? null : aksiPratinjauAktifF7();
  if (aksi) buatOperasiF7(aksi)(kerja, w, h, { mask });

  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  /* Checkerboard halus agar transparansi terlihat jelas */
  const chk = 8;
  for (let y = 0; y < cv.height; y += chk) {
    for (let x = 0; x < cv.width; x += chk) {
      ctx.fillStyle = ((x / chk + y / chk) & 1) ? '#1c2028' : '#252932';
      ctx.fillRect(x, y, chk, chk);
    }
  }
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sctx = src.getContext('2d');
  const img = sctx.createImageData(w, h);
  new Uint32Array(img.data.buffer).set(kerja);
  sctx.putImageData(img, 0, 0);
  const sc = Math.min((cv.width - 8) / w, (cv.height - 8) / h);
  const dw = Math.max(1, Math.round(w * sc));
  const dh = Math.max(1, Math.round(h * sc));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, Math.floor((cv.width - dw) / 2), Math.floor((cv.height - dh) / 2), dw, dh);

  /* Segarkan histogram SVG live bila berada di sub-tab Levels */
  const hw = document.getElementById('px-f7-hist-wrap');
  if (hw && stF7.tab === 'warna' && stF7.subWarna === 'levels') {
    hw.innerHTML = renderHistogramSvg(hitungHistogram(kerja, mask), stF7.lvlCh);
  }
}

function ambilPaletF8() {
  if (!stF8.kunciPalet) return null;
  const p = ambilPaletProyekU32();
  return p.length ? p : null;
}

function gambarBufferKeCanvas(buf, w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  new Uint32Array(img.data.buffer).set(buf);
  c.putImageData(img, 0, 0);
  return cv;
}

async function unduhBufferPng(buf, w, h, namaFile) {
  const cv = gambarBufferKeCanvas(buf, w, h);
  const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
  if (!blob) { toast(tr('Gagal mengekspor PNG')); return; }
  await simpanBerkasPerangkat(namaFile, blob, 'image/png');
  toast(`${tr('PNG disimpan')}: ${namaFile}`);
}

function bangunMapPbr(jenis) {
  const p = proyekAktif;
  if (!p) return null;
  const komp = komposisiFrame(p, p.frameAktif);
  if (jenis === 'normal') return hasilkanNormalMap(komp, p.lebar, p.tinggi, { kekuatan: stF8.normalStr, invertY: stF8.invertY });
  if (jenis === 'height') return hasilkanHeightMap(komp, p.lebar, p.tinggi, { mode: 'siluet' });
  if (jenis === 'emission') return hasilkanEmissionMap(komp, p.lebar, p.tinggi, { ambang: stF8.emisThr });
  if (jenis === 'specular') return hasilkanSpecularMap(komp, p.lebar, p.tinggi);
  const nMap = hasilkanNormalMap(komp, p.lebar, p.tinggi, { kekuatan: stF8.normalStr, invertY: stF8.invertY });
  return pratinjauCahayaNormal(komp, nMap, p.lebar, p.tinggi, { sudutDerajat: stF8.sudut, elevasi: stF8.elevasi });
}

function renderPratinjauF8() {
  const cv = document.getElementById('px-f8-prev');
  if (!cv || !proyekAktif) return;
  const p = proyekAktif;
  let w = p.lebar, h = p.tinggi;
  let buf;
  if (stF8.tab === 'relight') {
    buf = komposisiFrame(p, p.frameAktif);
    efekAutoShading(buf, w, h, {
      sudutDerajat: stF8.sudut, elevasi: stF8.elevasi,
      kekuatan: stF8.kekuatan / 100, hueShift: stF8.hueShift,
      dither: stF8.dither, paletU32: ambilPaletF8(),
    });
  } else if (stF8.tab === 'pbr') {
    buf = bangunMapPbr(stF8.pbrView);
  } else if (stF8.tab === 'tile') {
    const base = komposisiFrame(p, p.frameAktif);
    const tepi = hexKeU32(stF8.autoTepiHex || '#1a1c2c');
    const atlas = stF8.autoMode === '47'
      ? hasilkanAutotile47(base, w, h, { warnaTepi: tepi, tebalTepi: stF8.autoTebal })
      : hasilkanAutotile16(base, w, h, { warnaTepi: tepi, tebalTepi: stF8.autoTebal });
    w = atlas.width; h = atlas.height; buf = atlas.data;
  } else {
    buf = komposisiFrame(p, p.frameAktif);
    hapusLatarOtomatis(buf, w, h, { toleransi: stF8.bgTol, deFringe: stF8.bgDeFringe });
  }

  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  const chk = 8;
  for (let y = 0; y < cv.height; y += chk) {
    for (let x = 0; x < cv.width; x += chk) {
      ctx.fillStyle = ((x / chk + y / chk) & 1) ? '#1c2028' : '#252932';
      ctx.fillRect(x, y, chk, chk);
    }
  }
  const src = gambarBufferKeCanvas(buf, w, h);
  const sc = Math.min((cv.width - 8) / w, (cv.height - 8) / h);
  const dw = Math.max(1, Math.round(w * sc));
  const dh = Math.max(1, Math.round(h * sc));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, Math.floor((cv.width - dw) / 2), Math.floor((cv.height - dh) / 2), dw, dh);
  const lbl = document.getElementById('px-f8-prev-lbl');
  if (lbl) {
    lbl.textContent = stF8.tab === 'relight'
      ? `RELIGHT ${stF8.sudut}°`
      : stF8.tab === 'pbr'
        ? stF8.pbrView.toUpperCase()
        : stF8.tab === 'tile'
          ? `AUTOTILE ${stF8.autoMode} · ${w}×${h}`
          : tr('PRATINJAU');
  }
}

function segarkanModalDom() {
  const root = document.getElementById('px-root');
  if (!root || !modalAktif) return;
  root.querySelector('.px-modal-bg')?.remove();
  root.insertAdjacentHTML('beforeend', renderModalHtml());
  if (modalAktif === 'pixelate' && pixSumber) renderPratinjauPixelate();
  if (modalAktif === 'teks') renderPratinjauTeks();
  if (modalAktif === 'finishing') renderPratinjauF7();
  if (modalAktif === 'gamedev') renderPratinjauF8();
  if (modalAktif === 'f11') mulaiPratinjauModalF11();
  else hentiTimerModalF11();
  if (modalAktif === 'f12') mulaiPratinjauModalF12();
  else hentiTimerModalF12();
  if (modalAktif === 'f13' && stF13.tab === 'tekstur') renderPratinjauTexModal();
}

async function muatCachePro() {
  try {
    const K = await import('../asisten/karakter.js?v=20261216024527');
    const semua = K.daftarKarakter().filter(k => !K.adalahKarakterKhusus(k));
    stF9.karListCache = semua.map(k => ({ id: k.id, nama: k.nama }));
    if (!stF9.karId && stF9.karListCache.length) stF9.karId = stF9.karListCache[0].id;
  } catch { stF9.karListCache = []; }
  try {
    const M = await import('../musik/mesin.js?v=20261216024527');
    const st = M.keadaan?.() || null;
    stF9.musikInfoCache = ambilInfoAudioAktif(st);
    if (stF9.musikInfoCache.bpmSaran) stF9.bpm = stF9.musikInfoCache.bpmSaran;
  } catch { stF9.musikInfoCache = { tersedia: false, judul: '', bpmSaran: 120 }; }
}

async function unduhTeks(namaFile, isi, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([isi], { type: mime });
  await simpanBerkasPerangkat(namaFile, blob, mime);
  toast(`${tr('Tersimpan')}: ${namaFile}`);
}

function segarkanTombolProTopbar() {
  const root = document.getElementById('px-root');
  const btn = root?.querySelector('[data-px-modal="pro"]');
  if (btn) btn.classList.toggle('on', opsi.shakeAmp > 0 || opsi.tampilPivotHitbox || (opsi.butaWarna && opsi.butaWarna !== 'off'));
  const btn11 = root?.querySelector('[data-px-modal="f11"]');
  if (btn11) btn11.classList.toggle('on', !!opsi.cycleAktif);
  const btn12 = root?.querySelector('[data-px-modal="f12"]');
  if (btn12) btn12.classList.toggle('on', !!proyekAktif?.indeks?.aktif);
  const btn13 = root?.querySelector('[data-px-modal="f13"]');
  if (btn13) btn13.classList.toggle('on', !!opsi.tampilInspector);
}

function opsiTeksturAktif() {
  return {
    jenis: stF13.jenis,
    biome: stF13.biome,
    paletHex: stF13.lockPal ? ambilPaletAktifHex() : null,
    skala: stF13.skala,
    seed: stF13.seed,
    dither: stF13.dither,
    shading: stF13.shading,
  };
}

function renderPratinjauTexModal() {
  if (!proyekAktif || modalAktif !== 'f13' || stF13.tab !== 'tekstur') return;
  const o = opsiTeksturAktif();
  const base = hasilkanTeksturProsedural(proyekAktif.lebar, proyekAktif.tinggi, o);
  const buf = stF13.isoMode
    ? petaKubusIsometrik(base, base, base, proyekAktif.lebar, proyekAktif.tinggi, { outW: proyekAktif.lebar, outH: proyekAktif.tinggi, shading: o.shading })
    : base;
  gambarBufferKeCanvasId('px-f13-tex-prev', buf, proyekAktif.lebar, proyekAktif.tinggi);
}

function gambarRefInspector() {
  const cv = document.getElementById('px-insp-ref');
  if (!cv || !refInspImg) return;
  const w = Math.max(16, Math.round(Math.min(360, refInspImg.naturalWidth || 120) * (stF13.refZoom || 1)));
  const h = Math.max(16, Math.round(Math.min(360, refInspImg.naturalHeight || 120) * (stF13.refZoom || 1)));
  cv.width = Math.max(1, refInspImg.naturalWidth || w);
  cv.height = Math.max(1, refInspImg.naturalHeight || h);
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  cv.classList.toggle('gray', !!stF13.refGray);
  const ctx = cv.getContext('2d');
  if (ctx) { ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(refInspImg, 0, 0, cv.width, cv.height); }
}

function segarkanInspector1x() {
  if (!proyekAktif || !opsi.tampilInspector) return;
  const komp = komposisiFrame(proyekAktif, proyekAktif.frameAktif || 0);
  gambarBufferKeCanvasId('px-insp-1x', komp, proyekAktif.lebar, proyekAktif.tinggi);
}

function segarkanInspectorDom() {
  const stage = document.getElementById('px-stage');
  if (!stage || !proyekAktif) return;
  const lama = document.getElementById('px-insp');
  if (lama) lama.outerHTML = renderInspectorHtml(proyekAktif, opsi, stF13);
  segarkanInspector1x();
  gambarRefInspector();
  segarkanTombolProTopbar();
}

function jalankanBuatIsoBlock() {
  if (!proyekAktif) return false;
  const o = opsiTeksturAktif();
  const ok = jalankanAksiStruktur(p => !!terapkanKubusIsoKeLayer(p, o));
  if (ok) toast(tr('Blok Isometrik 2:1 dibuat di layer baru'));
  return ok;
}

function hentiTimerModalF12() {
  if (timerRigPrev) { clearInterval(timerRigPrev); timerRigPrev = null; }
  if (rafStage) { cancelAnimationFrame(rafStage); rafStage = null; }
  stageInput.left = false;
  stageInput.right = false;
  stageInput.jump = false;
}

function renderPratinjauRigModal() {
  if (!proyekAktif || modalAktif !== 'f12' || stF12.tab !== 'rig') return;
  const rigBase = normalisasiRig(proyekAktif);
  const posed = stF12.rigPreset === 'rest'
    ? rigBase
    : evaluasiRigPose(rigBase, stF12.rigPreset, stF12.rigPhase / Math.max(2, stF12.rigFrames));
  const buf = renderPoseRig(proyekAktif, posed, proyekAktif.frameAktif || 0);
  gambarBufferKeCanvasId('px-f12-rig-prev', buf, proyekAktif.lebar, proyekAktif.tinggi);
  if (stF12.rigOverlay) {
    const cv = document.getElementById('px-f12-rig-prev');
    const ctx = cv?.getContext?.('2d');
    if (ctx) {
      const wm = hitungTransformDuniaRig(posed);
      const byId = new Map(posed.bones.map(b => [b.id, b]));
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1;
      for (const b of posed.bones) {
        const pt = wm.get(b.id);
        if (!pt) continue;
        if (b.parentId && byId.has(b.parentId)) {
          const parT = wm.get(b.parentId);
          if (parT) {
            ctx.beginPath();
            ctx.moveTo(parT.wx, parT.wy);
            ctx.lineTo(pt.wx, pt.wy);
            ctx.stroke();
          }
        }
        ctx.fillStyle = b.parentId ? '#facc15' : '#38bdf8';
        ctx.fillRect(Math.round(pt.wx) - 1, Math.round(pt.wy) - 1, 2, 2);
      }
      ctx.restore();
    }
  }
}

function mulaiPratinjauModalF12() {
  hentiTimerModalF12();
  if (!proyekAktif) return;
  if (stF12.tab === 'rig') {
    renderPratinjauRigModal();
    if (stF12.rigPlaying) {
      timerRigPrev = setInterval(() => {
        if (modalAktif !== 'f12' || stF12.tab !== 'rig' || !stF12.rigPlaying) {
          if (timerRigPrev) { clearInterval(timerRigPrev); timerRigPrev = null; }
          return;
        }
        stF12.rigPhase = (stF12.rigPhase + 1) % Math.max(2, stF12.rigFrames);
        renderPratinjauRigModal();
      }, Math.max(50, Number(stF12.rigDurasi) || 100));
    }
  } else if (stF12.tab === 'stage') {
    stageState.skala = stF12.stageSkala;
    stageState.speed = stF12.stageSpeed;
    stageState.parallaxBg = stF12.stageBg;
    stageState.parallaxMid = stF12.stageMid;
    lastStageTs = performance.now();
    const tick = now => {
      if (modalAktif !== 'f12' || stF12.tab !== 'stage' || !proyekAktif) { rafStage = null; return; }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastStageTs) / 1000));
      lastStageTs = now;
      langkahPlaytest(stageState, stageInput, dt, proyekAktif.frame.length, 8);
      const cv = document.getElementById('px-f12-stage-cv');
      const ctx = cv?.getContext?.('2d');
      if (ctx) {
        const buf = komposisiFrame(proyekAktif, stageState.frameIdx % Math.max(1, proyekAktif.frame.length));
        gambarStageParallax(ctx, stageState, proyekAktif, buf);
      }
      rafStage = requestAnimationFrame(tick);
    };
    rafStage = requestAnimationFrame(tick);
  }
}

function jalankanBakeRig(presetOverride = null) {
  if (!proyekAktif) return false;
  const preset = presetOverride || (stF12.rigPreset === 'rest' ? 'idle' : stF12.rigPreset);
  let hasil = null;
  const ok = jalankanAksiStruktur(p => {
    hasil = bakeRigKeTimeline(p, normalisasiRig(p), {
      preset,
      jumlahFrame: stF12.rigFrames,
      durasi: stF12.rigDurasi,
    });
    return !!hasil;
  });
  if (ok && hasil) {
    macroRec.catat('rig-bake', { preset, frames: hasil.jumlahFrame });
    toast(tr('Rig {n} ({f} frame) di-bake ke layer baru', { n: hasil.namaLayer, f: hasil.jumlahFrame }));
  }
  return ok;
}

function hentiTimerModalF11() {
  if (timerVfxPrev) { clearInterval(timerVfxPrev); timerVfxPrev = null; }
  if (timerTlPlay) { clearInterval(timerTlPlay); timerTlPlay = null; }
  stF11.tlPlaying = false;
}

function hentiCycleLive() {
  if (timerCycle) { clearInterval(timerCycle); timerCycle = null; }
  opsi.cycleAktif = false;
  opsi.cycleStep = 0;
  segarkanTombolProTopbar();
  kontrolKanvas?.segarkan();
}

function mulaiCycleLive() {
  if (timerCycle) { clearInterval(timerCycle); timerCycle = null; }
  if (!Array.isArray(stF11.cycleColors) || stF11.cycleColors.length < 2) {
    toast(tr('Pilih minimal 2 warna untuk Palette Cycling'));
    return false;
  }
  opsi.cycleColors = stF11.cycleColors.slice();
  opsi.cycleMode = stF11.cycleMode;
  opsi.cycleStep = 0;
  opsi.cycleAktif = true;
  timerCycle = setInterval(() => {
    if (!proyekAktif || !opsi.cycleAktif) { hentiCycleLive(); return; }
    opsi.cycleStep = (opsi.cycleStep + 1) % 10000;
    kontrolKanvas?.segarkan();
  }, Math.max(50, Math.min(400, Number(stF11.cycleMs) || 120)));
  segarkanTombolProTopbar();
  kontrolKanvas?.segarkan();
  return true;
}

function gambarBufferKeCanvasId(id, buf, w, h) {
  const cv = document.getElementById(id);
  if (!cv || !buf || !w || !h) return;
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(w, h);
  new Uint32Array(img.data.buffer).set(buf);
  ctx.putImageData(img, 0, 0);
}

function ambilPaletAktifHex() {
  if (!proyekAktif) return null;
  if (Array.isArray(proyekAktif.paletKustom) && proyekAktif.paletKustom.length >= 2) return proyekAktif.paletKustom;
  return cariPalet(proyekAktif.paletId)?.warna || null;
}

function renderPratinjauVfxModal() {
  if (!proyekAktif || modalAktif !== 'f11' || stF11.tab !== 'vfx') return;
  const buf = renderPratinjauVfxFrame(proyekAktif.lebar, proyekAktif.tinggi, {
    jenis: stF11.vfxJenis,
    frameIdx: stF11.vfxPrevFrame,
    jumlahFrame: stF11.vfxFrames,
    kepadatan: stF11.vfxPadat,
    ukuran: stF11.vfxUkuran,
    seed: stF11.vfxSeed,
    kunciPalet: stF11.vfxLockPal,
    paletHex: ambilPaletAktifHex(),
    glow: stF11.vfxGlow,
  });
  gambarBufferKeCanvasId('px-f11-vfx-prev', buf, proyekAktif.lebar, proyekAktif.tinggi);
}

function renderPratinjauTlModal() {
  if (!proyekAktif || modalAktif !== 'f11' || stF11.tab !== 'timelapse') return;
  const info = timelapseRec.getInfo();
  if (!info.jumlahLangkah) return;
  const idx = Math.max(0, Math.min(info.jumlahLangkah - 1, stF11.tlIdx));
  stF11.tlIdx = idx;
  const buf = timelapseRec.bangunFrame(idx);
  gambarBufferKeCanvasId('px-f11-tl-prev', buf, info.w, info.h);
  const v = document.getElementById('px-f11-tl-v');
  if (v) v.textContent = `${idx + 1}/${info.jumlahLangkah}`;
  const sc = document.getElementById('px-f11-tl-scrub');
  if (sc) sc.value = String(idx);
}

function mulaiPratinjauModalF11() {
  hentiTimerModalF11();
  if (stF11.tab === 'vfx') {
    stF11.vfxPrevFrame = 0;
    renderPratinjauVfxModal();
    timerVfxPrev = setInterval(() => {
      if (modalAktif !== 'f11' || stF11.tab !== 'vfx') { hentiTimerModalF11(); return; }
      stF11.vfxPrevFrame = (stF11.vfxPrevFrame + 1) % Math.max(2, stF11.vfxFrames);
      renderPratinjauVfxModal();
    }, Math.max(50, Number(stF11.vfxDurasi) || 85));
  } else if (stF11.tab === 'timelapse') {
    renderPratinjauTlModal();
  }
}

function jalankanBakeVfx(jenisOverride = null) {
  if (!proyekAktif) return false;
  let hasil = null;
  const ok = jalankanAksiStruktur(p => {
    hasil = hasilkanVfxPartikel(p, {
      jenis: jenisOverride || stF11.vfxJenis,
      jumlahFrame: stF11.vfxFrames,
      kepadatan: stF11.vfxPadat,
      ukuran: stF11.vfxUkuran,
      seed: stF11.vfxSeed,
      kunciPalet: stF11.vfxLockPal,
      paletHex: ambilPaletAktifHex(),
      glow: stF11.vfxGlow,
      durasi: stF11.vfxDurasi,
    });
    return !!hasil;
  });
  if (ok && hasil) {
    macroRec.catat('vfx', { jenis: hasil.jenis, frames: hasil.jumlahFrame, seed: stF11.vfxSeed });
    toast(tr('VFX {n} ({f} frame) dibuat di layer baru', { n: hasil.namaLayer, f: hasil.jumlahFrame }));
  }
  return ok;
}

function jalankanPerintahF9(aksi) {
  if (!proyekAktif) return false;
  if (aksi === 'secondary') {
    let n = 0;
    const ok = jalankanAksiStruktur(p => { n = hasilkanSecondaryMotion(p, { jumlahFrame: stF9.jmlFrame, amplitudo: stF9.amp }).length; return n > 0; });
    if (ok) { macroRec.catat('secondary', { jumlahFrame: stF9.jmlFrame, amp: stF9.amp }); toast(tr('{n} frame Secondary Motion dibuat', { n })); }
    return ok;
  }
  if (aksi === 'idle') {
    let n = 0;
    const ok = jalankanAksiStruktur(p => { n = hasilkanIdleBounce(p, { jumlahFrame: stF9.jmlFrame }).length; return n > 0; });
    if (ok) { macroRec.catat('idle', { jumlahFrame: stF9.jmlFrame }); toast(tr('{n} frame Idle + Kedip dibuat', { n })); }
    return ok;
  }
  if (aksi === 'squash') {
    let n = 0;
    const ok = jalankanAksiStruktur(p => { n = hasilkanSquashStretch(p).length; return n > 0; });
    if (ok) { macroRec.catat('squash'); toast(tr('{n} frame Squash & Stretch dibuat', { n })); }
    return ok;
  }
  if (aksi === 'smear') {
    const ok = jalankanAksiStruktur(p => !!hasilkanSmearFrame(p, { dx: 3, dy: 0 }));
    if (ok) { macroRec.catat('smear'); toast(tr('Smear Frame ditambahkan')); }
    return ok;
  }
  if (aksi === 'flash') {
    const ok = jalankanAksiStruktur(p => !!sisipkanImpactFlash(p, { warnaHex: '#ffffff' }));
    if (ok) { macroRec.catat('flash'); toast(tr('Impact Flash ditambahkan')); }
    return ok;
  }
  if (aksi === 'shake') {
    opsi.shakeAmp = opsi.shakeAmp === 0 ? 2 : opsi.shakeAmp === 2 ? 4 : 0;
    opsi.tampilPivotHitbox = opsi.shakeAmp > 0 ? opsi.tampilPivotHitbox : opsi.tampilPivotHitbox;
    segarkanTombolProTopbar();
    kontrolKanvas?.segarkan();
    return true;
  }
  if (aksi === 'snap-save') {
    const rec = buatSnapshotProyek(proyekAktif);
    snapshotsF9.unshift(rec);
    if (snapshotsF9.length > 6) snapshotsF9.pop();
    simpanSnapshotsKeLokal(proyekAktif.id, snapshotsF9);
    toast(tr('Snapshot disimpan: {l}', { l: rec.label }));
    return true;
  }
  return false;
}

function jalankanCommandPalette(cmdId) {
  const root = document.getElementById('px-root');
  if (!cmdId || !proyekAktif) return;
  if (cmdId.startsWith('alat:')) {
    const alat = cmdId.slice(5);
    kontrolKanvas?.batalPoligon?.();
    kontrolKanvas?.batalBezier?.();
    opsi.alat = alat;
    root?.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === alat));
    segarkanOptBar();
    kontrolKanvas?.segarkan();
    tutupModalAktif();
    return;
  }
  if (cmdId.startsWith('modal:')) {
    modalAktif = cmdId.slice(6);
    if (modalAktif === 'pro') { void muatCachePro().then(() => { if (modalAktif === 'pro') segarkanModalDom(); }); }
    segarkanModalDom();
    return;
  }
  if (cmdId.startsWith('f9:')) {
    const act = cmdId.slice(3);
    jalankanPerintahF9(act === 'snap' ? 'snap-save' : act);
    tutupModalAktif();
    return;
  }
  if (cmdId === 'f11:vfx-api') { jalankanBakeVfx('api'); tutupModalAktif(); return; }
  if (cmdId === 'f11:cycle-toggle') { if (opsi.cycleAktif) hentiCycleLive(); else mulaiCycleLive(); tutupModalAktif(); return; }
  if (cmdId === 'f11:tl-gif') {
    timelapseRec.muat(proyekAktif.id);
    if (!timelapseRec.getInfo().jumlahLangkah) timelapseRec.rekamProyek(proyekAktif);
    const bytes = encodeTimelapseGif(timelapseRec, { skala: stF11.tlSkala });
    if (bytes) {
      const slug = (proyekAktif.nama || 'karya').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'karya';
      void simpanBerkasPerangkat(`${slug}-timelapse.gif`, new Blob([bytes], { type: 'image/gif' }), 'image/gif');
      toast(tr('Time-Lapse GIF disimpan'));
    }
    tutupModalAktif();
    return;
  }
  if (cmdId === 'f12:rig-walk') { jalankanBakeRig('walk'); tutupModalAktif(); return; }
  if (cmdId === 'f12:playtest') { modalAktif = 'f12'; stF12.tab = 'stage'; segarkanModalDom(); return; }
  if (cmdId === 'f12:indeks-on') {
    const ok = jalankanAksiStruktur(p => !!aktifkanModeIndeks(p));
    if (ok) toast(tr('Mode Indexed Live diaktifkan'));
    segarkanTombolProTopbar();
    tutupModalAktif();
    return;
  }
  if (cmdId === 'toggle:liveLight') { opsi.liveLightAktif = !opsi.liveLightAktif; kontrolKanvas?.segarkan(); tutupModalAktif(); return; }
  if (cmdId === 'toggle:inspector') { opsi.tampilInspector = !opsi.tampilInspector; segarkanInspectorDom(); tutupModalAktif(); return; }
  if (cmdId === 'f13:iso-block') { jalankanBuatIsoBlock(); tutupModalAktif(); return; }
  if (cmdId === 'f13:ai-critique') { modalAktif = 'f13'; stF13.tab = 'ai'; segarkanModalDom(); return; }
  if (cmdId === 'toggle:grayscale') { opsi.cekGrayscale = !opsi.cekGrayscale; if (opsi.cekGrayscale) opsi.cekSiluet = false; kontrolKanvas?.segarkan(); tutupModalAktif(); return; }
  if (cmdId === 'toggle:siluet') { opsi.cekSiluet = !opsi.cekSiluet; if (opsi.cekSiluet) opsi.cekGrayscale = false; kontrolKanvas?.segarkan(); tutupModalAktif(); return; }
  if (cmdId.startsWith('cb:')) {
    opsi.butaWarna = cmdId.slice(3);
    segarkanTombolProTopbar();
    kontrolKanvas?.segarkan();
    tutupModalAktif();
  }
}

function tutupModalAktif() {
  const root = document.getElementById('px-root');
  hentiTimerModalF11();
  hentiTimerModalF12();
  modalAktif = null;
  if (!proyekAktif) { renderRoot(); return; }
  root?.querySelector('.px-modal-bg')?.remove();
}

function renderRoot() {
  const root = document.getElementById('px-root');
  if (!root) return;
  if (kontrolKanvas) { kontrolKanvas.hancurkan(); kontrolKanvas = null; }
  sinkronKelasBody(!!proyekAktif);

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
        if (tabDockAktif === 'layer') segarkanDockDom();
        if (opsi.timelineBuka) segarkanTimelineDom();
        jadwalSimpan();
      },
      onAmbilWarna: (w, sekunder) => {
        if (sekunder) opsi.warnaSekunder = w;
        else { opsi.warnaPrimer = w; catatWarnaBaru(w); }
        segarkanDockDom();
        toast(`${tr('Warna diambil')}: ${u32KeHex(w)}`);
      },
      onSeleksiUbah: () => segarkanOptBar(),
      onGestureUndo: () => {
        if (riwayat.bisaUndo()) { jalankanUndo(); toast(tr('Urungkan (2 jari)')); }
      },
      onGestureRedo: () => {
        if (riwayat.bisaRedo()) { jalankanRedo(); toast(tr('Ulangi (3 jari)')); }
      },
    });
    if (refImgCache) kontrolKanvas.setGambarReferensi(refImgCache);
    kontrolKanvas.fitLayar();

    if (palEl) {
      pasangSeretSv(palEl, () => opsi.warnaPrimer, (u, final) => {
        opsi.warnaPrimer = u;
        if (final) { catatWarnaBaru(u); segarkanDockDom(); }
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

function resetStateProyek() {
  pemutar.berhenti();
  clearTimeout(timerSimpan);
  opsi.simetriX = null;
  opsi.simetriY = null;
  opsi.tagAktifId = '';
  opsi.cekGrayscale = false;
  opsi.cekSiluet = false;
  opsi.cekCleanUp = false;
  opsi.liveLightAktif = false;
  opsi.guideThirds = false;
  opsi.guideGolden = false;
  opsi.guideAnatomi = false;
  opsi.guideSafe = false;
  opsi.guidePersp = 0;
  opsi.shakeAmp = 0;
  opsi.tampilPivotHitbox = false;
  opsi.butaWarna = 'off';
  hentiTimerModalF11();
  hentiTimerModalF12();
  hentiCycleLive();
  stF12.tab = stF12.tab || 'rig';
  opsi.tampilInspector = false;
  dragInsp = null;
  stF11.tlProyekId = '';
  stF9.snapProyekId = '';
  stF7.tampilAsli = false;
  stF7.diagCache = null;
  riwayat.kosongkan();
  modalAktif = null;
  panelPaletMobileBuka = false;
}

function pindahFrameKe(idxBaru) {
  if (!proyekAktif || !proyekAktif.frame?.length) return;
  pemutar.berhenti();
  kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
  const n = proyekAktif.frame.length;
  proyekAktif.frameAktif = ((idxBaru % n) + n) % n;
  segarkanTimelineDom();
  if (tabDockAktif === 'layer') segarkanDockDom();
  kontrolKanvas?.segarkan();
}

function jalankanUndo() {
  if (!proyekAktif) return false;
  pemutar.berhenti();
  if (kontrolKanvas?.adaFloating()) {
    kontrolKanvas.batalFloating();
    segarkanOptBar();
    return true;
  }
  if (!riwayat.undo(proyekAktif)) return false;
  kontrolKanvas?.segarkan();
  segarkanDockDom();
  segarkanTimelineDom();
  segarkanTombolRiwayat();
  segarkanInfoDimensi();
  jadwalSimpan();
  return true;
}

function jalankanRedo() {
  if (!proyekAktif) return false;
  pemutar.berhenti();
  if (kontrolKanvas?.adaFloating()) kontrolKanvas.batalFloating();
  if (!riwayat.redo(proyekAktif)) return false;
  kontrolKanvas?.segarkan();
  segarkanDockDom();
  segarkanTimelineDom();
  segarkanTombolRiwayat();
  segarkanInfoDimensi();
  jadwalSimpan();
  return true;
}

/** Perbarui UI pemilih warna in-place tanpa menghancurkan slider/input yang sedang aktif diseret/diketik! */
function perbaruiWarnaInPlace(u, { hueOverride = null, skipHex = false } = {}) {
  const palEl = document.getElementById('px-pal');
  const pri = document.getElementById('px-rc-pri');
  const hexCss = u32KeHex(u, true);
  const hex6 = u32KeHex(u, false);
  if (pri) pri.style.background = hexCss;
  if (!palEl) return;
  const sw = palEl.querySelector('.px-sw-main');
  if (sw) sw.style.background = hexCss;
  if (!skipHex) {
    const hx = palEl.querySelector('[data-px-hex]');
    if (hx) hx.value = hex6;
  }
  const { r, g, b } = u32KeRgba(u);
  const { h, s, v } = rgbKeHsv(r, g, b);
  const hPakai = hueOverride !== null ? hueOverride : h;
  const hueRgb = hsvKeRgb(hPakai, 1, 1);
  const svBox = palEl.querySelector('[data-px-sv]');
  if (svBox) svBox.style.background = `rgb(${hueRgb.r},${hueRgb.g},${hueRgb.b})`;
  const dot = palEl.querySelector('.px-sv-dot');
  if (dot) {
    dot.style.left = `${Math.round(s * 100)}%`;
    dot.style.top = `${Math.round((1 - v) * 100)}%`;
  }
  if (hueOverride === null) {
    const hueIn = palEl.querySelector('[data-px-hue]');
    if (hueIn) hueIn.value = String(h);
  }
  const rampBtns = palEl.querySelectorAll('.px-ramp-c');
  if (rampBtns.length) {
    const ramp = buatRampHueShift(u, rampBtns.length);
    rampBtns.forEach((btn, idx) => {
      const rhx = u32KeHex(ramp[idx], false);
      btn.dataset.pxPilihHex = rhx;
      btn.style.background = rhx;
      btn.title = rhx;
    });
  }
}

let urutanBuka = 0;
async function bukaProyek(id) {
  const tiket = ++urutanBuka;
  const p = await muatProyek(id);
  if (tiket !== urutanBuka) return;
  if (!p) {
    toast(tr('Proyek tidak ditemukan'));
    renderRoot();
    return;
  }
  resetStateProyek();
  proyekAktif = p;
  stF11.tlProyekId = p.id;
  timelapseRec.muat(p.id);
  if (!timelapseRec.getInfo().jumlahLangkah) timelapseRec.rekamProyek(p);
  renderRoot();
}

async function buatDanBuka({ nama, lebar, tinggi, paletId = 'endesga32' }) {
  const p = buatProyekBaru({ nama, lebar, tinggi, paletId });
  await simpanProyek(p);
  resetStateProyek();
  proyekAktif = p;
  renderRoot();
}

let antreBukaId = null;

export function antreBukaProyekPiksel(id) {
  antreBukaId = id || null;
}

export async function segarkanSesudahRender() {
  const tiket = ++urutanBuka;
  const daftar = await daftarProyek();
  if (tiket !== urutanBuka) return;
  daftarCache = daftar;
  if (antreBukaId) {
    const target = antreBukaId;
    antreBukaId = null;
    await bukaProyek(target);
    return;
  }
  renderRoot();
}

export function saatMeninggalkanPiksel() {
  urutanBuka++;
  antreBukaId = null;
  pemutar.berhenti();
  clearTimeout(timerSimpan);
  sinkronKelasBody(false);
  kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
  if (proyekAktif) simpanProyek(proyekAktif);
  if (kontrolKanvas) { kontrolKanvas.hancurkan(); kontrolKanvas = null; }
}

/** Penangan tombol Kembali (Android / browser) untuk Studio Piksel. */
export function tanganiKembaliStudioPiksel() {
  const root = document.getElementById('px-root');
  if (!root || !document.body.contains(root)) return false;
  if (modalAktif) { tutupModalAktif(); return true; }
  if (panelPaletMobileBuka) {
    panelPaletMobileBuka = false;
    root.querySelector('.px-ws')?.classList.remove('pal-open');
    return true;
  }
  if (kontrolKanvas?.adaPoligonAktif()) { kontrolKanvas.batalPoligon(); return true; }
  if (kontrolKanvas?.adaSeleksi()) { kontrolKanvas.batalSeleksi(); return true; }
  if (proyekAktif) {
    hentiTimerModalF11();
    hentiTimerModalF12();
    hentiCycleLive();
    kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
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
      tutupModalAktif();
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

    /* Buka modal baru / ekspor / transform / kanvas / efek / tampilan / animasi / pixelate */
    const modBtn = e.target.closest('[data-px-modal]');
    if (modBtn) {
      modalAktif = modBtn.dataset.pxModal;
      if (modalAktif === 'pixelate' && !proyekAktif && pixOpsi.palet === 'proyek') {
        pixOpsi.palet = 'auto16';
      }
      if (modalAktif === 'finishing') stF7.diagCache = null;
      if (modalAktif === 'pro') { void muatCachePro().then(() => { if (modalAktif === 'pro') segarkanModalDom(); }); }
      segarkanModalDom();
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

    /* ── Fase 4: Event Timeline Animasi, Cel Matrix, Linked Cel, & Frame Tags ── */
    if (e.target.closest('[data-px-toggle-tl]') && proyekAktif) {
      opsi.timelineBuka = !opsi.timelineBuka;
      if (!opsi.timelineBuka) pemutar.berhenti();
      root.querySelectorAll('[data-px-toggle-tl]').forEach(b => {
        if (b.classList.contains('px-ib')) b.classList.toggle('on', opsi.timelineBuka);
      });
      segarkanTimelineDom();
      return;
    }

    const tlF = e.target.closest('[data-px-tl-f]');
    if (tlF && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      proyekAktif.frameAktif = Number(tlF.dataset.pxTlF) || 0;
      segarkanTimelineDom();
      if (tabDockAktif === 'layer') segarkanDockDom();
      kontrolKanvas?.segarkan();
      return;
    }

    const tlCel = e.target.closest('[data-px-tl-cel]');
    if (tlCel && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const [li, fi] = tlCel.dataset.pxTlCel.split(':').map(Number);
      proyekAktif.layerAktif = Math.max(0, Math.min(proyekAktif.layer.length - 1, li));
      proyekAktif.frameAktif = Math.max(0, Math.min(proyekAktif.frame.length - 1, fi));
      segarkanTimelineDom();
      segarkanDockDom();
      kontrolKanvas?.segarkan();
      return;
    }

    const tlTag = e.target.closest('[data-px-tl-tag]');
    if (tlTag && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const tid = tlTag.dataset.pxTlTag;
      opsi.tagAktifId = opsi.tagAktifId === tid ? '' : tid;
      if (opsi.tagAktifId) {
        const tg = (proyekAktif.tags || []).find(x => x.id === opsi.tagAktifId);
        if (tg) proyekAktif.frameAktif = tg.dari;
      }
      segarkanTimelineDom();
      if (tabDockAktif === 'layer') segarkanDockDom();
      kontrolKanvas?.segarkan();
      return;
    }

    const tlAct = e.target.closest('[data-px-tl-act]');
    if (tlAct && proyekAktif) {
      const act = tlAct.dataset.pxTlAct;
      const fi = proyekAktif.frameAktif || 0;
      const li = proyekAktif.layerAktif || 0;
      if (act === 'play') {
        if (proyekAktif.frame.length <= 1) toast(tr('Tambah minimal 2 frame untuk memutar animasi'));
        else {
          kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
          pemutar.toggle();
        }
      } else if (act === 'prev') {
        pindahFrameKe(fi - 1);
      } else if (act === 'next') {
        pindahFrameKe(fi + 1);
      } else if (act === 'tambah') {
        if (jalankanAksiStruktur(p => !!tambahFrame(p, { salin: false }))) toast(tr('Frame baru ditambahkan'));
      } else if (act === 'duplikat') {
        if (jalankanAksiStruktur(p => !!duplikatFrame(p, fi))) toast(tr('Frame diduplikat'));
      } else if (act === 'hapus') {
        if (jalankanAksiStruktur(p => hapusFrame(p, fi))) toast(tr('Frame dihapus'));
      } else if (act === 'link') {
        if (jalankanAksiStruktur(p => tautkanCel(p, li, fi, fi - 1))) toast(tr('Cel ditautkan ke frame sebelumnya'));
      } else if (act === 'unlink') {
        if (jalankanAksiStruktur(p => lepasTautanCel(p, li, fi))) toast(tr('Tautan cel dilepas'));
      }
      return;
    }

    const setFps = e.target.closest('[data-px-set-fps]');
    if (setFps && proyekAktif) {
      const fps = Number(setFps.dataset.pxSetFps) || 8;
      if (jalankanAksiStruktur(p => aturFpsSemuaFrame(p, fps))) {
        toast(`${tr('Semua frame diatur ke')} ${fps} FPS`);
      }
      return;
    }

    const tagCol = e.target.closest('[data-px-tag-col]');
    if (tagCol) {
      warnaTagPilihan = tagCol.dataset.pxTagCol;
      root.querySelectorAll('[data-px-tag-col]').forEach(b => b.classList.toggle('on', b === tagCol));
      return;
    }

    if (e.target.closest('[data-px-tag-tambah]') && proyekAktif) {
      const nama = document.getElementById('px-tag-nama')?.value?.trim() || 'idle';
      const dari = (Number(document.getElementById('px-tag-dari')?.value) || 1) - 1;
      const ke = (Number(document.getElementById('px-tag-ke')?.value) || proyekAktif.frame.length) - 1;
      if (jalankanAksiStruktur(p => !!tambahTag(p, { nama, dari, ke, warna: warnaTagPilihan }))) {
        segarkanModalDom();
        toast(`${tr('Tag ditambahkan')}: ${nama}`);
      }
      return;
    }

    const tagHapus = e.target.closest('[data-px-tag-hapus]');
    if (tagHapus && proyekAktif) {
      const tid = tagHapus.dataset.pxTagHapus;
      if (opsi.tagAktifId === tid) opsi.tagAktifId = '';
      if (jalankanAksiStruktur(p => hapusTag(p, tid))) {
        segarkanModalDom();
        toast(tr('Tag dihapus'));
      }
      return;
    }

    /* ── Fase 3: Event Modal Simetri & Tampilan ── */
    const simBtn = e.target.closest('[data-px-sim]');
    if (simBtn && proyekAktif) {
      opsi.simetri = simBtn.dataset.pxSim;
      segarkanOptBar();
      segarkanModalDom();
      const topBtn = root.querySelector('[data-px-modal="tampilan"]');
      if (topBtn) topBtn.classList.toggle('on', opsi.simetri !== 'off' || opsi.tiledMode || opsi.isoGrid || !!refImgCache);
      kontrolKanvas?.segarkan();
      return;
    }
    if (e.target.closest('[data-px-sim-reset]') && proyekAktif) {
      opsi.simetriX = null;
      opsi.simetriY = null;
      segarkanModalDom();
      kontrolKanvas?.segarkan();
      return;
    }
    if (e.target.closest('[data-px-ref-hapus]')) {
      refImgCache = null;
      kontrolKanvas?.setGambarReferensi(null);
      segarkanModalDom();
      toast(tr('Gambar referensi dihapus'));
      return;
    }

    /* ── Fase 7: Event Modal Finishing, Color Mastering & Clean-Up ── */
    const f7Tab = e.target.closest('[data-px-f7-tab]');
    if (f7Tab) {
      stF7.tab = f7Tab.dataset.pxF7Tab;
      if (stF7.tab === 'cleanup') stF7.diagCache = null;
      segarkanModalDom();
      return;
    }
    const f7Sub = e.target.closest('[data-px-f7-sub]');
    if (f7Sub) { stF7.subWarna = f7Sub.dataset.pxF7Sub; segarkanModalDom(); return; }
    const f7Scope = e.target.closest('[data-px-f7-scope]');
    if (f7Scope && !f7Scope.disabled) { stF7.cakupan = f7Scope.dataset.pxF7Scope; segarkanModalDom(); return; }
    if (e.target.closest('[data-px-f7-ba]')) {
      stF7.tampilAsli = !stF7.tampilAsli;
      const ba = e.target.closest('[data-px-f7-ba]');
      ba.classList.toggle('on', stF7.tampilAsli);
      ba.textContent = stF7.tampilAsli ? tr('ASLI') : tr('PRATINJAU');
      renderPratinjauF7();
      return;
    }
    const f7Sudut = e.target.closest('[data-px-f7-sudut]');
    if (f7Sudut) { stF7.sudut = Number(f7Sudut.dataset.pxF7Sudut); stF7.prevFin = 'bevel-up'; segarkanModalDom(); return; }
    const f7Aa = e.target.closest('[data-px-f7-aa]');
    if (f7Aa) { stF7.aaLevel = f7Aa.dataset.pxF7Aa; stF7.prevFin = 'aa'; segarkanModalDom(); return; }
    const f7LvlCh = e.target.closest('[data-px-f7-lvlch]');
    if (f7LvlCh) { stF7.lvlCh = f7LvlCh.dataset.pxF7Lvlch; segarkanModalDom(); return; }
    const f7Curve = e.target.closest('[data-px-f7-curve]');
    if (f7Curve) {
      const pr = PRESET_CURVES.find(x => x.id === f7Curve.dataset.pxF7Curve);
      if (pr) {
        stF7.kurvaPreset = pr.id;
        stF7.kurvaTitik = pr.titik.slice();
        segarkanModalDom();
      }
      return;
    }
    const f7Gm = e.target.closest('[data-px-f7-gm]');
    if (f7Gm) { stF7.gradMapId = f7Gm.dataset.pxF7Gm; segarkanModalDom(); return; }
    const f7Reset = e.target.closest('[data-px-f7-reset-sub]');
    if (f7Reset) {
      if (f7Reset.dataset.pxF7ResetSub === 'levels') {
        stF7.lvlInBlack = 0; stF7.lvlGamma = 1; stF7.lvlInWhite = 255; stF7.lvlOutBlack = 0; stF7.lvlOutWhite = 255;
      } else if (f7Reset.dataset.pxF7ResetSub === 'balance') {
        stF7.balShR = 0; stF7.balShB = 0; stF7.balMidR = 0; stF7.balMidG = 0; stF7.balHiR = 0; stF7.balHiB = 0;
      }
      segarkanModalDom();
      return;
    }
    if (e.target.closest('[data-px-f7-rescan]') && proyekAktif) {
      stF7.diagCache = kontrolKanvas?.ambilDiagCleanUp?.() || null;
      segarkanModalDom();
      toast(tr('Pemindaian Clean-Up selesai'));
      return;
    }
    const f7Apply = e.target.closest('[data-px-f7-apply]');
    if (f7Apply && proyekAktif) {
      const aksi = f7Apply.dataset.pxF7Apply;
      const res = kontrolKanvas?.terapkanOperasiBatch(buatOperasiF7(aksi), {
        cakupan: stF7.cakupan,
        tagAktifId: opsi.tagAktifId,
      });
      if (res?.terkunci) toast(tr('Layer sedang dikunci'));
      else if (res?.ok) {
        stF7.diagCache = null;
        if (stF7.tab === 'cleanup') segarkanModalDom();
        else renderPratinjauF7();
        toast(res.frameCount > 1
          ? tr('Efek diterapkan ke {n} frame ({p} px)', { n: res.frameCount, p: res.berubah })
          : tr('Efek diterapkan ({p} px)', { p: res.berubah }));
      } else {
        toast(tr('Tidak ada piksel yang berubah'));
      }
      return;
    }

    /* ── Fase 9: Event Modal Pro Pipeline, Animasi Lanjutan & Ekosistem Hara ── */
    const cmdRun = e.target.closest('[data-px-cmd-run]');
    if (cmdRun) { jalankanCommandPalette(cmdRun.dataset.pxCmdRun); return; }
    const f9Tab = e.target.closest('[data-px-f9-tab]');
    if (f9Tab) {
      stF9.tab = f9Tab.dataset.pxF9Tab;
      if (stF9.tab === 'asisten' || stF9.tab === 'anim') {
        void muatCachePro().then(() => { if (modalAktif === 'pro') segarkanModalDom(); });
      }
      segarkanModalDom();
      return;
    }
    const f9Cb = e.target.closest('[data-px-f9-cb]');
    if (f9Cb) {
      opsi.butaWarna = f9Cb.dataset.pxF9Cb;
      if (opsi.butaWarna !== 'off') { opsi.cekGrayscale = false; opsi.cekSiluet = false; }
      segarkanTombolProTopbar();
      kontrolKanvas?.segarkan();
      segarkanModalDom();
      return;
    }
    const f9Shift = e.target.closest('[data-px-f9-shift]');
    if (f9Shift && proyekAktif) {
      const [dx, dy] = f9Shift.dataset.pxF9Shift.split(',').map(Number);
      if (jalankanAksiStruktur(p => geserLintasFrame(p, dx, dy) > 0)) toast(tr('Semua frame digeser'));
      return;
    }
    const f9MacroRun = e.target.closest('[data-px-f9-macro-run]');
    if (f9MacroRun) {
      const m = macroRec.daftar().find(x => x.id === f9MacroRun.dataset.pxF9MacroRun);
      if (m) {
        for (const step of m.langkah) jalankanPerintahF9(step.aksi);
        toast(tr('Macro dijalankan: {n}', { n: m.nama }));
      }
      return;
    }
    const f9SnapLoad = e.target.closest('[data-px-f9-snap-load]');
    if (f9SnapLoad && proyekAktif) {
      const rec = snapshotsF9.find(s => s.id === f9SnapLoad.dataset.pxF9SnapLoad);
      if (rec && pulihkanSnapshotProyek(proyekAktif, rec)) {
        segarkanDockDom();
        segarkanTimelineDom();
        kontrolKanvas?.segarkan();
        jadwalSimpan();
        toast(tr('Snapshot dipulihkan'));
      }
      return;
    }
    const f9SnapDel = e.target.closest('[data-px-f9-snap-del]');
    if (f9SnapDel && proyekAktif) {
      const idx = snapshotsF9.findIndex(s => s.id === f9SnapDel.dataset.pxF9SnapDel);
      if (idx >= 0) {
        snapshotsF9.splice(idx, 1);
        simpanSnapshotsKeLokal(proyekAktif.id, snapshotsF9);
        segarkanModalDom();
      }
      return;
    }
    const f9MacroDel = e.target.closest('[data-px-f9-macro-del]');
    if (f9MacroDel) {
      macroRec.hapus(f9MacroDel.dataset.pxF9MacroDel);
      segarkanModalDom();
      return;
    }
    const f9HbDel = e.target.closest('[data-px-f9-hb-del]');
    if (f9HbDel && proyekAktif) {
      normalisasiMetaProyek(proyekAktif);
      const i = Number(f9HbDel.dataset.pxF9HbDel);
      if (i >= 0 && i < proyekAktif.hitboxes.length) {
        proyekAktif.hitboxes.splice(i, 1);
        kontrolKanvas?.segarkan();
        jadwalSimpan();
        segarkanModalDom();
      }
      return;
    }
    const f9Bit = e.target.closest('[data-px-f9-fbit]');
    if (f9Bit) {
      const [x, y] = f9Bit.dataset.pxF9Fbit.split(',').map(Number);
      const mask = 1 << (4 - x);
      stF9.fontGrid[y] = (stF9.fontGrid[y] || 0) ^ mask;
      f9Bit.classList.toggle('on', !!(stF9.fontGrid[y] & mask));
      return;
    }
    const f9Act = e.target.closest('[data-px-f9-act]');
    if (f9Act && proyekAktif) {
      const act = f9Act.dataset.pxF9Act;
      if (['secondary', 'idle', 'squash', 'smear', 'flash', 'shake', 'snap-save'].includes(act)) {
        jalankanPerintahF9(act);
        segarkanModalDom();
        return;
      }
      if (act === 'macro-tog') {
        const st = macroRec.status();
        if (st.merekam) { macroRec.henti(); toast(tr('Macro disimpan')); }
        else { macroRec.mulai(); toast(tr('Merekam macro — jalankan aksi animasi')); }
        segarkanModalDom();
        return;
      }
      if (act === 'macro-exp') {
        await unduhTeks('hara-pixel-macros.json', macroRec.eksporJson(), 'application/json');
        return;
      }
      if (act === 'macro-imp') {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json,application/json';
        inp.onchange = async () => {
          const f = inp.files?.[0];
          if (!f) return;
          try {
            const n = macroRec.imporJson(await f.text());
            toast(tr('{n} macro diimpor', { n }));
            segarkanModalDom();
          } catch { toast(tr('Berkas macro JSON tidak valid')); }
        };
        inp.click();
        return;
      }
      if (act === 'add-hitbox') {
        normalisasiMetaProyek(proyekAktif);
        proyekAktif.hitboxes.push({
          id: `HB${proyekAktif.hitboxes.length + 1}`,
          nama: `Box ${proyekAktif.hitboxes.length + 1}`,
          jenis: 'hitbox',
          x: Math.floor(proyekAktif.lebar * 0.25),
          y: Math.floor(proyekAktif.tinggi * 0.25),
          w: Math.max(4, Math.floor(proyekAktif.lebar * 0.5)),
          h: Math.max(4, Math.floor(proyekAktif.tinggi * 0.5)),
        });
        opsi.tampilPivotHitbox = true;
        segarkanTombolProTopbar();
        kontrolKanvas?.segarkan();
        jadwalSimpan();
        segarkanModalDom();
        return;
      }
      if (act === 'dl-collision') {
        const slug = (proyekAktif.nama || 'sprite').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        await unduhTeks(`${slug}-collision.json`, JSON.stringify(eksporCollisionJson(proyekAktif), null, 2), 'application/json');
        return;
      }
      if (act === 'sync-bpm') {
        const ms = sinkronTimelineKeBpm(proyekAktif, stF9.bpm);
        segarkanTimelineDom();
        jadwalSimpan();
        toast(tr('Durasi disinkron ke {b} BPM ({m} ms/frame)', { b: stF9.bpm, m: ms }));
        return;
      }
      if (act === 'cmd') { modalAktif = 'cmd'; stF9.cmdQuery = ''; segarkanModalDom(); return; }
      if (act === 'font-clear') { stF9.fontGrid = [0, 0, 0, 0, 0, 0, 0]; segarkanModalDom(); return; }
      if (act === 'font-save') {
        if (!stF9.fontAktifObj) stF9.fontAktifObj = buatTemplateFontKustom(stF9.fontNama, 5, 7);
        stF9.fontAktifObj.nama = stF9.fontNama || 'Pixel Kustom';
        const ch = (stF9.fontChar || 'A').slice(0, 1);
        stF9.fontAktifObj.glifs[ch] = stF9.fontGrid.slice();
        simpanFontKustom(stF9.fontAktifObj);
        toast(tr('Glif "{c}" disimpan ke {n}', { c: ch, n: stF9.fontAktifObj.nama }));
        segarkanModalDom();
        return;
      }
      if (act === 'import-ase') {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.ase,.aseprite';
        inp.onchange = async () => {
          const f = inp.files?.[0];
          if (!f) return;
          try {
            const u8 = new Uint8Array(await f.arrayBuffer());
            const baru = await parseAsepritePenuh(u8, f.name);
            await simpanProyek(baru);
            tutupModalAktif();
            await bukaProyek(baru.id);
            toast(tr('Proyek .ase diimpor: {w}×{h}, {n} frame', { w: baru.lebar, h: baru.tinggi, n: baru.frame.length }));
          } catch (err) {
            try {
              const info = parseAsepriteRingkas(new Uint8Array(await f.arrayBuffer()));
              toast(tr('Berkas .ase valid: {w}×{h}, {n} frame ({d}-bit)', { w: info.width, h: info.height, n: info.frames, d: info.depth }));
            } catch { toast(err.message || tr('Berkas .ase tidak valid')); }
          }
        };
        inp.click();
        return;
      }
      if (act === 'new-kar') {
        try {
          const K = await import('../asisten/karakter.js?v=20261216024527');
          const baru = K.buatKarakter({ nama: proyekAktif.nama || 'Sprite Karakter' });
          stF9.karId = baru.id;
          await muatCachePro();
          segarkanModalDom();
          toast(tr('Karakter baru dibuat: {n}', { n: baru.nama }));
        } catch { toast(tr('Gagal membuat karakter baru')); }
        return;
      }
      if (act === 'send-slot' || act === 'send-pack') {
        if (!stF9.karId) { toast(tr('Buat atau pilih karakter kustom dulu')); return; }
        try {
          const K = await import('../asisten/karakter.js?v=20261216024527');
          const patchSprites = {};
          const sc = stF9.karSkala || 8;
          const buatDataUrlFrame = fi => {
            const komp = komposisiFrame(proyekAktif, fi);
            const cv = gambarBufferKeCanvas(komp, proyekAktif.lebar, proyekAktif.tinggi);
            const out = document.createElement('canvas');
            out.width = proyekAktif.lebar * sc;
            out.height = proyekAktif.tinggi * sc;
            const c = out.getContext('2d');
            c.imageSmoothingEnabled = false;
            c.drawImage(cv, 0, 0, out.width, out.height);
            return out.toDataURL('image/png');
          };
          if (act === 'send-slot') {
            patchSprites[stF9.slotEkspresi] = buatDataUrlFrame(proyekAktif.frameAktif || 0);
          } else {
            for (let i = 0; i < SLOT_EKSPRESI_8.length; i++) {
              const fi = Math.min(proyekAktif.frame.length - 1, i);
              patchSprites[SLOT_EKSPRESI_8[i].id] = buatDataUrlFrame(fi);
            }
          }
          const ok = K.simpanKarakter(stF9.karId, { avatar: { ekspresiSprites: patchSprites } });
          if (ok) toast(act === 'send-slot' ? tr('Sprite dipasang ke slot {s}', { s: stF9.slotEkspresi }) : tr('Paket 8-State Sprite dipasang ke karakter'));
          else toast(tr('Karakter ini terkunci dan tidak bisa diubah'));
        } catch { toast(tr('Gagal mengirim sprite ke Asisten Hara')); }
        return;
      }
    }
    const f9Exp = e.target.closest('[data-px-f9-exp]');
    if (f9Exp && proyekAktif) {
      const kind = f9Exp.dataset.pxF9Exp;
      const slug = (proyekAktif.nama || 'sprite').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const komp = komposisiFrame(proyekAktif, proyekAktif.frameAktif);
      if (kind === 'apng') {
        const bytes = encodeApngAnimasi(proyekAktif, { skala: stF9.apngSkala });
        await simpanBerkasPerangkat(`${slug}.apng`, new Blob([bytes], { type: 'image/apng' }), 'image/apng');
        toast(tr('APNG animasi disimpan'));
      } else if (kind === 'upscale') {
        const up = upscaleBuffer(komp, proyekAktif.lebar, proyekAktif.tinggi, stF9.upscaleAlgo);
        await unduhBufferPng(up.data, up.w, up.h, `${slug}-${stF9.upscaleAlgo}.png`);
      } else if (kind === 'crt') {
        const crt = terapkanEfekCrt(komp, proyekAktif.lebar, proyekAktif.tinggi);
        await unduhBufferPng(crt, proyekAktif.lebar, proyekAktif.tinggi, `${slug}-crt.png`);
      } else if (kind === 'maxrects') {
        const atlas = buatSpriteSheetMaxRects(proyekAktif, { skala: 1, namaGambar: `${slug}-packed.png` });
        await unduhBufferPng(atlas.data, atlas.w, atlas.h, `${slug}-packed.png`);
        await unduhTeks(`${slug}-packed.json`, JSON.stringify(atlas.json, null, 2), 'application/json');
      } else if (kind === 'ase') {
        const bytes = encodeAsepriteFile(proyekAktif);
        await simpanBerkasPerangkat(`${slug}.ase`, new Blob([bytes], { type: 'application/octet-stream' }), 'application/octet-stream');
        toast(tr('Berkas Aseprite .ase disimpan'));
      } else if (kind === 'tsx') {
        await unduhTeks(`${slug}.tsx`, buatTilesetTsx(proyekAktif, opsi.tileUkuran || 16, `${slug}.png`), 'application/xml');
      } else if (kind === 'godot') {
        const sheetObj = buatSpriteSheetMaxRects(proyekAktif, { skala: 1, namaGambar: `${slug}.png` });
        await unduhTeks(`${slug}.tres`, buatTemplateGodotTres(proyekAktif, { namaPng: `${slug}.png`, sheetObj }), 'text/plain');
      } else if (kind === 'unity') {
        const sheetObj = buatSpriteSheetMaxRects(proyekAktif, { skala: 1, namaGambar: `${slug}.png` });
        await unduhTeks(`${slug}.png.meta`, buatTemplateUnityMeta(proyekAktif, { sheetObj }), 'text/plain');
      } else if (kind === 'phaser') {
        const sheetObj = buatSpriteSheetMaxRects(proyekAktif, { skala: 1, namaGambar: `${slug}.png` });
        await unduhTeks(`${slug}-phaser.json`, buatTemplatePhaserJson(proyekAktif, { namaPng: `${slug}.png`, sheetObj }), 'application/json');
      } else if (kind === 'css') {
        await unduhTeks(`${slug}-sprite.css`, buatTemplateCssSprite(proyekAktif, { namaPng: `${slug}.png` }), 'text/css');
      } else if (kind === 'svg') {
        await unduhTeks(`${slug}.svg`, buatTemplateSvgPixel(komp, proyekAktif.lebar, proyekAktif.tinggi), 'image/svg+xml');
      } else if (kind === 'heatmap') {
        const hm = buatHeatmapWarna(komp, proyekAktif.lebar, proyekAktif.tinggi);
        await unduhBufferPng(hm, proyekAktif.lebar, proyekAktif.tinggi, `${slug}-heatmap.png`);
      } else if (kind === 'bmfont') {
        const obj = stF9.fontAktifObj || buatTemplateFontKustom(stF9.fontNama, 5, 7);
        await unduhTeks(`${slug}-font.bmf.json`, JSON.stringify(eksporBmFontJson(obj), null, 2), 'application/json');
      }
      return;
    }

    /* ── Fase 13: Event Modal Texture, World, Inspector & AI Studio ── */
    if (e.target.closest('[data-px-insp-close]')) { opsi.tampilInspector = false; segarkanInspectorDom(); return; }
    if (e.target.closest('[data-px-insp-scale]')) {
      stF13.inspScale = stF13.inspScale >= 4 ? 1 : stF13.inspScale + 1;
      segarkanInspectorDom();
      return;
    }
    if (e.target.closest('[data-px-insp-open]')) {
      modalAktif = 'f13';
      stF13.tab = 'inspector';
      segarkanModalDom();
      return;
    }
    if (e.target.id === 'px-insp-ref' && refInspImg) {
      const cv = e.target;
      const rect = cv.getBoundingClientRect();
      const ix = Math.max(0, Math.min(cv.width - 1, Math.floor(((e.clientX - rect.left) / Math.max(1, rect.width)) * cv.width)));
      const iy = Math.max(0, Math.min(cv.height - 1, Math.floor(((e.clientY - rect.top) / Math.max(1, rect.height)) * cv.height)));
      const ctx = cv.getContext('2d');
      if (ctx) {
        const px = ctx.getImageData(ix, iy, 1, 1).data;
        const u = rgbaKeU32(px[0], px[1], px[2], 255);
        opsi.warnaPrimer = u;
        catatWarnaBaru(u);
        perbaruiWarnaInPlace(u);
        toast(`${tr('Warna diambil')}: ${u32KeHex(u, false)}`);
      }
      return;
    }
    const f13Tab = e.target.closest('[data-px-f13-tab]');
    if (f13Tab) { stF13.tab = f13Tab.dataset.pxF13Tab; segarkanModalDom(); return; }
    const f13Mode = e.target.closest('[data-px-f13-mode]');
    if (f13Mode) { stF13.isoMode = f13Mode.dataset.pxF13Mode === 'iso'; segarkanModalDom(); return; }
    const f13Jenis = e.target.closest('[data-px-f13-jenis]');
    if (f13Jenis) { stF13.jenis = f13Jenis.dataset.pxF13Jenis; segarkanModalDom(); return; }
    const f13Biome = e.target.closest('[data-px-f13-biome]');
    if (f13Biome) { stF13.biome = f13Biome.dataset.pxF13Biome; stF13.lockPal = false; segarkanModalDom(); return; }
    const f13Act = e.target.closest('[data-px-f13-act]');
    if (f13Act && proyekAktif) {
      const act = f13Act.dataset.pxF13Act;
      if (act === 'tex-dither') { stF13.dither = !stF13.dither; segarkanModalDom(); return; }
      if (act === 'tex-shade') { stF13.shading = !stF13.shading; segarkanModalDom(); return; }
      if (act === 'tex-lock') { stF13.lockPal = !stF13.lockPal; segarkanModalDom(); return; }
      if (act === 'tex-rand') { stF13.seed = Math.floor(Math.random() * 99999) + 1; segarkanModalDom(); return; }
      if (act === 'tex-apply') {
        const o = opsiTeksturAktif();
        const ok = jalankanAksiStruktur(p => !!(stF13.isoMode ? terapkanKubusIsoKeLayer(p, o) : terapkanTeksturKeLayer(p, o)));
        if (ok) toast(stF13.isoMode ? tr('Blok Isometrik 2:1 dibuat di layer baru') : tr('Tekstur seamless dibuat di layer baru'));
        return;
      }
      if (act === 'insp-toggle') { opsi.tampilInspector = !opsi.tampilInspector; segarkanInspectorDom(); segarkanModalDom(); return; }
      if (act === 'insp-gray') { stF13.refGray = !stF13.refGray; gambarRefInspector(); segarkanModalDom(); return; }
      if (act === 'insp-ref-clear') { stF13.refUrl = ''; refInspImg = null; segarkanInspectorDom(); segarkanModalDom(); return; }
      if (act === 'ai-mood') {
        const val = document.getElementById('px-f13-mood')?.value ?? stF13.moodQuery;
        stF13.moodQuery = val;
        stF13.moodResult = hasilkanPaletMood(val);
        segarkanModalDom();
        return;
      }
      if (act === 'ai-mood-apply') {
        const pal = stF13.moodResult || hasilkanPaletMood(stF13.moodQuery);
        proyekAktif.paletKustom = [...pal.warna, ...(proyekAktif.paletKustom || []).filter(h => !pal.warna.includes(h))].slice(0, 64);
        segarkanDockDom();
        jadwalSimpan();
        toast(tr('Palet mood diterapkan: {n}', { n: pal.nama }));
        return;
      }
      if (act === 'ai-prompt-next') { stF13.promptOffset++; segarkanModalDom(); return; }
      if (act === 'ai-autoname') {
        const saran = saranNamaLayerDanTag(proyekAktif);
        let berubah = 0;
        jalankanAksiStruktur(p => { berubah = terapkanSaranNama(p, saran); return berubah > 0; });
        toast(berubah > 0 ? tr('{n} nama layer diperbarui otomatis', { n: berubah }) : tr('Nama layer sudah rapi'));
        segarkanModalDom();
        return;
      }
      if (act === 'ai-ask') {
        toast(tr('Menganalisis karya…'));
        const res = await tanyaAiStudio(proyekAktif);
        stF13.aiReply = res.teks;
        stF13.aiSumber = res.sumber;
        if (modalAktif === 'f13' && stF13.tab === 'ai') segarkanModalDom();
        return;
      }
    }

    /* ── Fase 12: Event Modal Pro Rig & Live Engine ── */
    const f12Tab = e.target.closest('[data-px-f12-tab]');
    if (f12Tab) { stF12.tab = f12Tab.dataset.pxF12Tab; segarkanModalDom(); return; }
    const f12Rpre = e.target.closest('[data-px-f12-rpre]');
    if (f12Rpre) { stF12.rigPreset = f12Rpre.dataset.pxF12Rpre; stF12.rigPhase = 0; segarkanModalDom(); return; }
    const f12Ivar = e.target.closest('[data-px-f12-ivar]');
    if (f12Ivar && proyekAktif) {
      const ok = jalankanAksiStruktur(p => terapkanVarianIndeks(p, f12Ivar.dataset.pxF12Ivar));
      if (ok) toast(tr('Varian palet diterapkan ke semua frame'));
      segarkanModalDom();
      return;
    }
    const f12Act = e.target.closest('[data-px-f12-act]');
    if (f12Act && proyekAktif) {
      const act = f12Act.dataset.pxF12Act;
      if (act === 'rig-play') { stF12.rigPlaying = !stF12.rigPlaying; segarkanModalDom(); return; }
      if (act === 'rig-ov') { stF12.rigOverlay = !stF12.rigOverlay; segarkanModalDom(); return; }
      if (act === 'rig-bake') { jalankanBakeRig(); return; }
      if (act === 'rig-reset') {
        const rig = normalisasiRig(proyekAktif);
        for (const b of rig.bones) { b.sudut = 0; b.dx = 0; b.dy = 0; }
        stF12.rigPreset = 'rest';
        jadwalSimpan();
        segarkanModalDom();
        return;
      }
      if (act === 'rig-rebuild') {
        proyekAktif.rig = buatRigDefault(proyekAktif);
        jadwalSimpan();
        toast(tr('Rig dibuat ulang sesuai layer aktif'));
        segarkanModalDom();
        return;
      }
      if (act === 'stage-reset') {
        stageState.x = 72;
        stageState.y = stageState.groundY;
        stageState.vx = 0;
        stageState.vy = 0;
        stageState.camX = 0;
        stageState.facing = 1;
        return;
      }
      if (act === 'ind-on') {
        const ok = jalankanAksiStruktur(p => !!aktifkanModeIndeks(p));
        if (ok) toast(tr('Mode Indexed Live diaktifkan'));
        segarkanTombolProTopbar();
        segarkanModalDom();
        return;
      }
      if (act === 'ind-reset') {
        const ok = jalankanAksiStruktur(p => resetWarnaIndeks(p));
        if (ok) toast(tr('Warna slot indeks dikembalikan ke asli'));
        segarkanModalDom();
        return;
      }
      if (act === 'ind-off') {
        const ok = jalankanAksiStruktur(p => nonaktifkanModeIndeks(p));
        if (ok) toast(tr('Dikunci kembali ke mode RGBA'));
        segarkanTombolProTopbar();
        segarkanModalDom();
        return;
      }
    }

    /* ── Fase 11: Event Modal Motion & Magic (VFX Partikel, Palette Cycling, Time-Lapse) ── */
    const f11Tab = e.target.closest('[data-px-f11-tab]');
    if (f11Tab) { stF11.tab = f11Tab.dataset.pxF11Tab; segarkanModalDom(); return; }
    const f11Vfx = e.target.closest('[data-px-f11-vfx]');
    if (f11Vfx) { stF11.vfxJenis = f11Vfx.dataset.pxF11Vfx; segarkanModalDom(); return; }
    const f11Cpre = e.target.closest('[data-px-f11-cpre]');
    if (f11Cpre) {
      const pr = PRESET_CYCLE.find(x => x.id === f11Cpre.dataset.pxF11Cpre);
      if (pr) {
        stF11.cyclePreset = pr.id;
        stF11.cycleColors = pr.warna.slice();
        if (opsi.cycleAktif) mulaiCycleLive();
        segarkanModalDom();
      }
      return;
    }
    const f11Cdel = e.target.closest('[data-px-f11-cdel]');
    if (f11Cdel) {
      const idx = Number(f11Cdel.dataset.pxF11Cdel);
      stF11.cyclePreset = 'kustom';
      stF11.cycleColors.splice(idx, 1);
      if (opsi.cycleAktif) { if (stF11.cycleColors.length >= 2) mulaiCycleLive(); else hentiCycleLive(); }
      segarkanModalDom();
      return;
    }
    const f11Cadd = e.target.closest('[data-px-f11-cadd]');
    if (f11Cadd) {
      const hx = f11Cadd.dataset.pxF11Cadd;
      stF11.cyclePreset = 'kustom';
      const ex = stF11.cycleColors.indexOf(hx);
      if (ex >= 0) stF11.cycleColors.splice(ex, 1);
      else stF11.cycleColors.push(hx);
      if (opsi.cycleAktif) { if (stF11.cycleColors.length >= 2) mulaiCycleLive(); else hentiCycleLive(); }
      segarkanModalDom();
      return;
    }
    const f11Act = e.target.closest('[data-px-f11-act]');
    if (f11Act && proyekAktif) {
      const act = f11Act.dataset.pxF11Act;
      if (act === 'vfx-glow') { stF11.vfxGlow = !stF11.vfxGlow; segarkanModalDom(); return; }
      if (act === 'vfx-lock') { stF11.vfxLockPal = !stF11.vfxLockPal; segarkanModalDom(); return; }
      if (act === 'vfx-rand') { stF11.vfxSeed = Math.floor(Math.random() * 99999) + 1; segarkanModalDom(); return; }
      if (act === 'vfx-bake') { jalankanBakeVfx(); return; }
      if (act === 'cycle-toggle') {
        if (opsi.cycleAktif) hentiCycleLive(); else mulaiCycleLive();
        segarkanModalDom();
        return;
      }
      if (act === 'cycle-clear') {
        stF11.cyclePreset = 'kustom';
        stF11.cycleColors = [];
        hentiCycleLive();
        segarkanModalDom();
        return;
      }
      if (act === 'cycle-bake') {
        if (stF11.cycleColors.length < 2) { toast(tr('Pilih minimal 2 warna untuk Palette Cycling')); return; }
        hentiCycleLive();
        let n = 0;
        const ok = jalankanAksiStruktur(p => {
          n = bakePaletteCycle(p, stF11.cycleColors, { mode: stF11.cycleMode, durasi: stF11.cycleMs }).length;
          return n > 1;
        });
        if (ok) {
          macroRec.catat('cycle-bake', { mode: stF11.cycleMode, n });
          toast(tr('{n} frame Palette Cycling di-bake', { n }));
        }
        segarkanModalDom();
        return;
      }
      if (act === 'tl-play') {
        const info = timelapseRec.getInfo();
        if (info.jumlahLangkah <= 1) return;
        if (stF11.tlPlaying) {
          if (timerTlPlay) { clearInterval(timerTlPlay); timerTlPlay = null; }
          stF11.tlPlaying = false;
        } else {
          if (stF11.tlIdx >= info.jumlahLangkah - 1) stF11.tlIdx = 0;
          stF11.tlPlaying = true;
          const ms = Math.max(40, Math.round(280 / (stF11.tlSpeed || 2)));
          timerTlPlay = setInterval(() => {
            const inf = timelapseRec.getInfo();
            if (!stF11.tlPlaying || modalAktif !== 'f11' || stF11.tab !== 'timelapse' || inf.jumlahLangkah <= 1) {
              if (timerTlPlay) { clearInterval(timerTlPlay); timerTlPlay = null; }
              stF11.tlPlaying = false;
              return;
            }
            stF11.tlIdx = (stF11.tlIdx + 1) % inf.jumlahLangkah;
            renderPratinjauTlModal();
          }, ms);
        }
        segarkanModalDom();
        return;
      }
      if (act === 'tl-snap') {
        const ok = timelapseRec.rekamProyek(proyekAktif);
        stF11.tlIdx = Math.max(0, timelapseRec.getInfo().jumlahLangkah - 1);
        toast(ok ? tr('Langkah Time-Lapse direkam') : tr('Tidak ada perubahan piksel baru'));
        segarkanModalDom();
        return;
      }
      if (act === 'tl-clear') {
        if (timerTlPlay) { clearInterval(timerTlPlay); timerTlPlay = null; }
        stF11.tlPlaying = false;
        timelapseRec.hapus();
        stF11.tlIdx = 0;
        toast(tr('Rekaman Time-Lapse dihapus'));
        segarkanModalDom();
        return;
      }
      if (act === 'tl-gif') {
        const bytes = encodeTimelapseGif(timelapseRec, { skala: stF11.tlSkala });
        if (!bytes) { toast(tr('Belum ada langkah Time-Lapse')); return; }
        const slug = (proyekAktif.nama || 'karya').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'karya';
        await simpanBerkasPerangkat(`${slug}-timelapse.gif`, new Blob([bytes], { type: 'image/gif' }), 'image/gif');
        toast(tr('Time-Lapse GIF disimpan'));
        return;
      }
    }

    /* ── Fase 8: Event Modal Game-Dev, PBR, Tile Pro & Guide ── */
    const f8Tab = e.target.closest('[data-px-f8-tab]');
    if (f8Tab) { stF8.tab = f8Tab.dataset.pxF8Tab; segarkanModalDom(); return; }
    const f8Sudut = e.target.closest('[data-px-f8-sudut]');
    if (f8Sudut) {
      stF8.sudut = Number(f8Sudut.dataset.pxF8Sudut);
      opsi.liveLightSudut = stF8.sudut;
      segarkanModalDom();
      kontrolKanvas?.segarkan();
      return;
    }
    const f8Pbrv = e.target.closest('[data-px-f8-pbrv]');
    if (f8Pbrv) { stF8.pbrView = f8Pbrv.dataset.pxF8Pbrv; segarkanModalDom(); return; }
    const f8Amode = e.target.closest('[data-px-f8-amode]');
    if (f8Amode) { stF8.autoMode = f8Amode.dataset.pxF8Amode; segarkanModalDom(); return; }
    const f8Persp = e.target.closest('[data-px-f8-persp]');
    if (f8Persp) {
      opsi.guidePersp = Number(f8Persp.dataset.pxF8Persp) || 0;
      const gdBtn = root.querySelector('[data-px-modal="gamedev"]');
      if (gdBtn) gdBtn.classList.toggle('on', opsi.liveLightAktif || opsi.guideThirds || opsi.guideGolden || opsi.guideAnatomi || opsi.guideSafe || opsi.guidePersp > 0);
      segarkanModalDom();
      kontrolKanvas?.segarkan();
      return;
    }
    const f8Nidx = e.target.closest('[data-px-f8-nidx]');
    if (f8Nidx) {
      opsi.normalArahIdx = Number(f8Nidx.dataset.pxF8Nidx) || 4;
      opsi.alat = 'normal-kuas';
      root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === 'normal-kuas'));
      segarkanOptBar();
      if (modalAktif === 'gamedev') segarkanModalDom();
      return;
    }
    if (e.target.closest('[data-px-bez-batal]')) { kontrolKanvas?.batalBezier?.(); return; }
    if (e.target.closest('[data-px-f8-norm-layer]') && proyekAktif) {
      const ok = jalankanAksiStruktur(p => {
        const komp = komposisiFrame(p, p.frameAktif);
        const nm = hasilkanNormalMap(komp, p.lebar, p.tinggi, { kekuatan: stF8.normalStr, invertY: stF8.invertY });
        const nl = tambahLayer(p, 'Normal Map');
        if (!nl) return false;
        const f = p.frame[p.frameAktif] || p.frame[0];
        p.cels[kunciCel(nl.id, f.id)] = nm;
        return true;
      });
      if (ok) {
        opsi.alat = 'normal-kuas';
        root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === 'normal-kuas'));
        segarkanOptBar();
        tutupModalAktif();
        toast(tr('Layer Normal Map siap dilukis'));
      }
      return;
    }
    const f8DlMap = e.target.closest('[data-px-f8-dlmap]');
    if (f8DlMap && proyekAktif) {
      const jenis = f8DlMap.dataset.pxF8Dlmap;
      const buf = bangunMapPbr(jenis);
      const slug = (proyekAktif.nama || 'sprite').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const suf = { normal: '_n', height: '_h', emission: '_e', specular: '_s' }[jenis] || '_m';
      if (buf) await unduhBufferPng(buf, proyekAktif.lebar, proyekAktif.tinggi, `${slug}${suf}.png`);
      return;
    }
    if (e.target.closest('[data-px-f8-dl-auto]') && proyekAktif) {
      const base = komposisiFrame(proyekAktif, proyekAktif.frameAktif);
      const tepi = hexKeU32(stF8.autoTepiHex || '#1a1c2c');
      const atlas = stF8.autoMode === '47'
        ? hasilkanAutotile47(base, proyekAktif.lebar, proyekAktif.tinggi, { warnaTepi: tepi, tebalTepi: stF8.autoTebal })
        : hasilkanAutotile16(base, proyekAktif.lebar, proyekAktif.tinggi, { warnaTepi: tepi, tebalTepi: stF8.autoTebal });
      const slug = (proyekAktif.nama || 'tile').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await unduhBufferPng(atlas.data, atlas.width, atlas.height, `${slug}-autotile-${atlas.jumlah}.png`);
      return;
    }
    const f8Apply = e.target.closest('[data-px-f8-apply]');
    if (f8Apply && proyekAktif) {
      const aksi = f8Apply.dataset.pxF8Apply;
      const res = kontrolKanvas?.terapkanOperasiBatch((buf, w, h, { mask = null } = {}) => {
        if (aksi === 'autoshade') return efekAutoShading(buf, w, h, {
          sudutDerajat: stF8.sudut, elevasi: stF8.elevasi,
          kekuatan: stF8.kekuatan / 100, hueShift: stF8.hueShift,
          dither: stF8.dither, paletU32: ambilPaletF8(), mask,
        });
        if (aksi === 'offset') return offsetSeamless(buf, w, h);
        if (aksi === 'blend-tile') return blendingTepiSeamless(buf, w, h, { lebarTepi: stF8.tileBlendW, dither: stF8.tileDither });
        if (aksi === 'rmbg') return hapusLatarOtomatis(buf, w, h, { toleransi: stF8.bgTol, deFringe: stF8.bgDeFringe, mask });
        return 0;
      }, { cakupan: 'cel' });
      if (res?.terkunci) toast(tr('Layer sedang dikunci'));
      else if (res?.ok) {
        renderPratinjauF8();
        toast(tr('Efek diterapkan ({p} px)', { p: res.berubah }));
      } else {
        toast(tr('Tidak ada piksel yang berubah'));
      }
      return;
    }

    /* ── Fase 3: Event Modal Efek 1-Ketuk ── */
    const efBtn = e.target.closest('[data-px-efek]');
    if (efBtn && proyekAktif) {
      const spec = efBtn.dataset.pxEfek;
      let ok = false;
      if (spec.startsWith('outline:')) {
        const [, arah, posisi] = spec.split(':');
        ok = kontrolKanvas?.terapkanEfek('outline', { arah: Number(arah), posisi });
      } else {
        ok = kontrolKanvas?.terapkanEfek(spec);
      }
      toast(ok ? tr('Efek diterapkan') : tr('Tidak ada piksel yang berubah'));
      return;
    }
    if (e.target.closest('[data-px-efek-shadow]') && proyekAktif) {
      const dx = Number(document.getElementById('px-sh-dx')?.value) || 0;
      const dy = Number(document.getElementById('px-sh-dy')?.value) || 0;
      const ok = kontrolKanvas?.terapkanEfek('shadow', { dx, dy, opacity: 0.65 });
      toast(ok ? tr('Drop Shadow diterapkan') : tr('Tidak ada piksel yang berubah'));
      return;
    }
    if (e.target.closest('[data-px-efek-hsb]') && proyekAktif) {
      const hue = Number(document.getElementById('px-hsb-h')?.value) || 0;
      const sat = Number(document.getElementById('px-hsb-s')?.value) || 0;
      const bright = Number(document.getElementById('px-hsb-b')?.value) || 0;
      const ok = kontrolKanvas?.terapkanEfek('hsb', { hue, sat, bright });
      toast(ok ? tr('Penyesuaian HSB diterapkan') : tr('Tidak ada piksel yang berubah'));
      return;
    }

    /* ── Fase 3: Custom Stamp & Shading Mode ── */
    if (e.target.closest('[data-px-buat-stamp]') && proyekAktif) {
      if (kontrolKanvas?.buatStampDariKanvas()) {
        opsi.alat = 'stamp';
        root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === 'stamp'));
        segarkanOptBar();
        toast(`${tr('Stamp siap')}: ${kontrolKanvas.infoStamp()}`);
      } else {
        toast(tr('Area kosong — gambar sesuatu terlebih dulu'));
      }
      return;
    }
    const shMode = e.target.closest('[data-px-sh-mode]');
    if (shMode) {
      opsi.shadingMode = shMode.dataset.pxShMode;
      segarkanOptBar();
      return;
    }

    /* ── Fase 2: Modal Transformasi Tajam ── */
    const trBtn = e.target.closest('[data-px-tr]');
    if (trBtn && proyekAktif) {
      if (kontrolKanvas?.terapkanTransformasi(trBtn.dataset.pxTr)) toast(tr('Transformasi diterapkan'));
      else toast(tr('Layer sedang dikunci'));
      return;
    }
    if (e.target.closest('[data-px-tr-rot]') && proyekAktif) {
      const deg = Number(document.getElementById('px-rot-deg')?.value) || 0;
      if (kontrolKanvas?.terapkanTransformasi('rotsprite', deg)) toast(`${tr('RotSprite')} ${deg}°`);
      else toast(tr('Layer sedang dikunci'));
      return;
    }
    if (e.target.closest('[data-px-tr-skala]') && proyekAktif) {
      const pct = Number(document.getElementById('px-scl-pct')?.value) || 100;
      if (kontrolKanvas?.terapkanTransformasi('skala', pct)) toast(`${tr('Skala')} ${pct}%`);
      else toast(tr('Layer sedang dikunci'));
      return;
    }
    const ndg = e.target.closest('[data-px-nudge]');
    if (ndg && proyekAktif) {
      const [dx, dy] = ndg.dataset.pxNudge.split(',').map(Number);
      kontrolKanvas?.nudge(dx, dy);
      return;
    }

    /* ── Fase 2: Modal Ukuran & Pangkas Kanvas ── */
    const jgk = e.target.closest('[data-px-jangkar]');
    if (jgk) {
      jangkarKanvas = jgk.dataset.pxJangkar;
      root.querySelectorAll('[data-px-jangkar]').forEach(b => b.classList.toggle('on', b === jgk));
      return;
    }
    if (e.target.closest('[data-px-cv-ok]') && proyekAktif) {
      const w = Number(document.getElementById('px-cv-w')?.value) || proyekAktif.lebar;
      const h = Number(document.getElementById('px-cv-h')?.value) || proyekAktif.tinggi;
      const skalaKonten = !!document.getElementById('px-cv-skala')?.checked;
      if (jalankanAksiStruktur(p => ubahUkuranKanvas(p, w, h, { jangkar: jangkarKanvas, skalaKonten }))) {
        opsi.simetriX = null;
        opsi.simetriY = null;
        kontrolKanvas?.fitLayar();
        toast(`${tr('Ukuran kanvas')} ${proyekAktif.lebar}×${proyekAktif.tinggi}`);
      }
      tutupModalAktif();
      return;
    }
    if (e.target.closest('[data-px-cv-trim]') && proyekAktif) {
      const bbox = hitungBboxKonten(proyekAktif);
      if (!bbox) { toast(tr('Kanvas masih kosong')); return; }
      if (jalankanAksiStruktur(p => pangkasKanvas(p, bbox))) {
        opsi.simetriX = null;
        opsi.simetriY = null;
        kontrolKanvas?.fitLayar();
        toast(`${tr('Auto-Trim selesai')}: ${proyekAktif.lebar}×${proyekAktif.tinggi}`);
      }
      tutupModalAktif();
      return;
    }

    /* Skala & Tab Ekspor Fase 5 */
    const expTab = e.target.closest('[data-px-exp-tab]');
    if (expTab) {
      tabEksporAktif = expTab.dataset.pxExpTab;
      segarkanModalDom();
      return;
    }

    const expSc = e.target.closest('[data-px-exp-sc]');
    if (expSc) {
      const inp = document.getElementById('px-exp-skala');
      if (inp) inp.value = expSc.dataset.pxExpSc;
      root.querySelectorAll('[data-px-exp-sc]').forEach(b => b.classList.toggle('on', b === expSc));
      return;
    }

    const namaSlug = () => (proyekAktif?.nama || 'pixel').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'pixel';

    if (e.target.closest('[data-px-unduh-png]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 8;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const cv = renderKeKanvas(proyekAktif, { skala, latarHex });
      const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
      await simpanBerkasPerangkat(`${namaSlug()}-${skala}x.png`, blob, 'image/png');
      tutupModalAktif();
      toast(tr('PNG tajam berhasil disimpan'));
      return;
    }

    if (e.target.closest('[data-px-unduh-gif]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 4;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const tagId = document.getElementById('px-gif-tag')?.value || '';
      const bytes = encodeGifAnimasi(proyekAktif, { skala, latarHex, tagId });
      await simpanBerkasPerangkat(`${namaSlug()}-${skala}x.gif`, bytes, 'image/gif');
      tutupModalAktif();
      toast(tr('GIF Animasi berhasil disimpan'));
      return;
    }

    if ((e.target.closest('[data-px-unduh-sheet]') || e.target.closest('[data-px-unduh-atlas]')) && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const hanyaJson = !!e.target.closest('[data-px-unduh-atlas]');
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 4;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const tata = document.getElementById('px-sh-tata')?.value || 'horizontal';
      const padding = Number(document.getElementById('px-sh-pad')?.value) || 0;
      const namaPng = `${namaSlug()}-sheet.png`;
      const sheet = buatSpriteSheet(proyekAktif, { tata, skala, padding, latarHex, namaGambar: namaPng });
      if (!hanyaJson) {
        const cv = spriteSheetKeKanvas(sheet);
        const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
        await simpanBerkasPerangkat(namaPng, blob, 'image/png');
      }
      await simpanBerkasPerangkat(`${namaSlug()}-sheet.json`, JSON.stringify(sheet.json, null, 2), 'application/json');
      tutupModalAktif();
      toast(hanyaJson ? tr('JSON Atlas berhasil disimpan') : tr('Sprite Sheet PNG + JSON berhasil disimpan'));
      return;
    }

    if (e.target.closest('[data-px-unduh-zip]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 4;
      const zipBytes = await eksporZipPerFrame(proyekAktif, { skala });
      await simpanBerkasPerangkat(`${namaSlug()}-${skala}x-frames.zip`, zipBytes, 'application/zip');
      tutupModalAktif();
      toast(tr('ZIP per-frame berhasil disimpan'));
      return;
    }

    if (e.target.closest('[data-px-unduh-harapx]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const teks = serialisasiHarapx(proyekAktif);
      await simpanBerkasPerangkat(`${namaSlug()}.harapx`, teks, 'application/json');
      tutupModalAktif();
      toast(tr('Berkas proyek .harapx disimpan'));
      return;
    }

    /* Ekosistem Hara: Kirim karya ke Studio Foto */
    if (e.target.closest('[data-px-ke-studio-foto]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Math.max(4, Number(document.getElementById('px-exp-skala')?.value) || 8);
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const cv = renderKeKanvas(proyekAktif, { skala, latarHex });
      const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
      const namaBerkas = `${namaSlug()}-${skala}x.png`;
      await simpanProyek(proyekAktif);
      modalAktif = null;
      sinkronKelasBody(false);
      const { bukaBlobKeStudio } = await import('../foto/layar.js?v=20261216024527');
      go('foto');
      await bukaBlobKeStudio(blob, { nama: namaBerkas });
      toast(tr('Dibuka di Studio Foto Hara'));
      return;
    }

    /* Ekosistem Hara: Soundtrack Musik Hara (Putar/Jeda tanpa meninggalkan kanvas!) */
    const stBtn = e.target.closest('[data-px-soundtrack]');
    if (stBtn) {
      try {
        const M = await import('../musik/mesin.js?v=20261216024527');
        const st = typeof M.keadaan === 'function' ? M.keadaan() : null;
        if (st && st.id && typeof M.togglePutar === 'function') {
          const sedangMain = st.status === 'putar';
          await M.togglePutar();
          stBtn.classList.toggle('on', !sedangMain);
          toast(sedangMain ? tr('Soundtrack dijeda') : `${tr('Memutar')}: ${st.judul || tr('Musik Hara')}`);
        } else {
          toast(tr('Pilih lagu di Musik Hara untuk soundtrack'));
          go('musik');
        }
      } catch {
        go('musik');
      }
      return;
    }

    /* ── Fase 5: Event Modal Pixelate Foto ── */
    const pixFit = e.target.closest('[data-px-pix-fit]');
    if (pixFit) {
      pixOpsi.fit = pixFit.dataset.pxPixFit;
      root.querySelectorAll('[data-px-pix-fit]').forEach(b => b.classList.toggle('on', b === pixFit));
      renderPratinjauPixelate();
      return;
    }

    if (e.target.closest('[data-px-pix-ok]') && pixSumber) {
      const tw = proyekAktif ? proyekAktif.lebar : Math.max(8, Math.min(256, pixOpsi.lebar || 48));
      const th = proyekAktif ? proyekAktif.tinggi : Math.max(8, Math.min(256, pixOpsi.tinggi || 48));
      const { paletHex, jumlahWarna } = ambilPaletPixelate();
      const buf = pixelateRgbaKeBuffer(pixSumber.data, pixSumber.w, pixSumber.h, tw, th, {
        paletHex,
        jumlahWarna,
        dither: pixOpsi.dither,
        fit: pixOpsi.fit,
        kontras: pixOpsi.kontras,
        saturasi: pixOpsi.saturasi,
      });

      if (proyekAktif) {
        jalankanAksiStruktur(p => {
          const lBaru = tambahLayer(p, `Pixelate`);
          if (!lBaru) return false;
          const fr = p.frame[p.frameAktif] || p.frame[0];
          p.cels[kunciCel(lBaru.id, fr.id)] = buf;
          return true;
        });
        tutupModalAktif();
        toast(tr('Foto berhasil dikonversi ke Layer Baru'));
      } else {
        const palId = PALET_KURASI.some(x => x.id === pixOpsi.palet) ? pixOpsi.palet : 'endesga32';
        const p = buatProyekBaru({ nama: pixSumber.nama.replace(/\.[^.]+$/, '') || tr('Foto Piksel'), lebar: tw, tinggi: th, paletId: palId });
        p.cels[kunciCel(p.layer[0].id, p.frame[0].id)] = buf;
        await simpanProyek(p);
        resetStateProyek();
        proyekAktif = p;
        renderRoot();
        toast(tr('Foto berhasil dikonversi menjadi Karya Piksel'));
      }
      return;
    }

    const keBeranda = e.target.closest('[data-px-ke-beranda]');
    if (keBeranda && proyekAktif) {
      const slot = keBeranda.dataset.pxKeBeranda === 'atas' ? 'atas' : 'bawah';
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 8;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const tagId = document.getElementById('px-gif-tag')?.value || '';
      try {
        let blob = null;
        if (proyekAktif.frame.length > 1 && (tabEksporAktif === 'gif' || tabEksporAktif !== 'png')) {
          const bytes = encodeGifAnimasi(proyekAktif, { skala: Math.min(8, skala), latarHex, tagId });
          blob = new Blob([bytes], { type: 'image/gif' });
        } else {
          const cv = renderKeKanvas(proyekAktif, { skala: Math.max(4, Math.min(16, skala)), latarHex });
          blob = await new Promise(res => cv.toBlob(b => res(b), 'image/png'));
        }
        if (blob) {
          const { pasangMediaKeBeranda } = await import('../home/beranda-tema.js?v=20261216024527');
          await pasangMediaKeBeranda(slot, blob, { pixelArt: true });
          tutupModalAktif();
          toast(slot === 'atas'
            ? tr('Karya piksel dipasang ke Beranda Atas')
            : slot === 'latar'
              ? tr('Karya piksel dipasang ke Latar Beranda')
              : tr('Karya piksel dipasang ke Beranda Bawah'));
        }
      } catch {
        toast(tr('Gagal memasang ke Beranda'));
      }
      return;
    }

    if (e.target.closest('[data-px-simpan-catatan]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 8;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const tagId = document.getElementById('px-gif-tag')?.value || '';
      let dataUrl = '';
      if (tabEksporAktif === 'gif' && proyekAktif.frame.length > 1) {
        const bytes = encodeGifAnimasi(proyekAktif, { skala: Math.min(8, skala), latarHex, tagId });
        let bin = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        dataUrl = `data:image/gif;base64,${btoa(bin)}`;
      } else {
        dataUrl = renderKeKanvas(proyekAktif, { skala, latarHex }).toDataURL('image/png');
      }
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
      sinkronKelasBody(false);
      openNote(n.id);
      toast(tr('Karya piksel disimpan ke Catatan'));
      return;
    }

    /* Workspace controls */
    if (e.target.closest('[data-px-ke-galeri]')) {
      pemutar.berhenti();
      clearTimeout(timerSimpan);
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      if (proyekAktif) await simpanProyek(proyekAktif);
      daftarCache = await daftarProyek();
      resetStateProyek();
      proyekAktif = null;
      renderRoot();
      return;
    }

    if (e.target.closest('[data-px-undo]') && proyekAktif) { jalankanUndo(); return; }
    if (e.target.closest('[data-px-redo]') && proyekAktif) { jalankanRedo(); return; }

    const alatBtn = e.target.closest('[data-px-alat]');
    if (alatBtn) {
      opsi.alat = alatBtn.dataset.pxAlat;
      kontrolKanvas?.batalPoligon();
      kontrolKanvas?.batalBezier?.();
      root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === opsi.alat));
      segarkanOptBar();
      kontrolKanvas?.segarkan();
      if (opsi.alat === 'teks' && proyekAktif && !kontrolKanvas?.adaFloating?.()) {
        modalAktif = 'teks';
        segarkanModalDom();
      } else if (opsi.alat === 'tilemap' && proyekAktif && !stTile.tiles.length) {
        const res = ekstrakTilesetDariProyek(proyekAktif, opsi.tileUkuran);
        stTile.tiles = res.tiles;
        stTile.pilihIdx = 0;
        opsi.tileAktifBuf = res.tiles[0]?.data || null;
        segarkanOptBar();
        if (!res.tiles.length) { modalAktif = 'tilemap'; segarkanModalDom(); }
      }
      return;
    }

    /* ── Fase 6 · P6.5: Menu Cepat Ujung Jempol ── */
    /* Fase 6 · P6.5: Menu Cepat Ujung Jempol + Fase 7 Finishing */
    if (e.target.closest('[data-px-thumb-toggle]')) {
      thumbMenuBuka = !thumbMenuBuka;
      segarkanMenuJempolDom();
      return;
    }
    const qBtn = e.target.closest('[data-px-q]');
    if (qBtn && proyekAktif) {
      const cmd = qBtn.dataset.pxQ;
      thumbMenuBuka = false;
      segarkanMenuJempolDom();
      if (cmd.startsWith('alat:')) {
        opsi.alat = cmd.slice(5);
        root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === opsi.alat));
        segarkanOptBar();
        kontrolKanvas?.segarkan();
      } else if (cmd.startsWith('modal:')) {
        modalAktif = cmd.slice(6);
        if (modalAktif === 'pro') { void muatCachePro().then(() => { if (modalAktif === 'pro') segarkanModalDom(); }); }
        segarkanModalDom();
      } else if (cmd === 'tukar') {
        const tmp = opsi.warnaPrimer;
        opsi.warnaPrimer = opsi.warnaSekunder;
        opsi.warnaSekunder = tmp;
        segarkanDockDom();
      } else if (cmd === 'undo') jalankanUndo();
      else if (cmd === 'redo') jalankanRedo();
      else if (cmd === 'presisi') {
        opsi.modePresisi = !opsi.modePresisi;
        const btn = document.getElementById('px-thumb-draw');
        if (btn) btn.hidden = !opsi.modePresisi;
        segarkanOptBar();
        kontrolKanvas?.segarkan();
      } else if (cmd === 'fit') kontrolKanvas?.fitLayar();
      return;
    }

    /* ── Fase 6 · P6.1: Event Modal Teks Piksel ── */
    const txtRata = e.target.closest('[data-px-txt-rata]');
    if (txtRata) {
      stTeks.rata = txtRata.dataset.pxTxtRata;
      root.querySelectorAll('[data-px-txt-rata]').forEach(b => b.classList.toggle('on', b === txtRata));
      renderPratinjauTeks();
      return;
    }
    if (e.target.closest('[data-px-txt-ok]') && proyekAktif) {
      const isi = (document.getElementById('px-txt-in')?.value ?? stTeks.teks).trimEnd();
      if (!isi.trim()) { toast(tr('Ketik teks terlebih dahulu')); return; }
      stTeks.teks = isi;
      const frag = renderTeksDariHex(isi, {
        font: stTeks.font,
        warnaU32: opsi.warnaPrimer,
        skala: stTeks.skala,
        jarakHuruf: stTeks.jarakHuruf,
        jarakBaris: stTeks.jarakBaris,
        rata: stTeks.rata,
        outline: stTeks.outline,
        outlineHex: stTeks.outlineHex,
        bayangan: stTeks.bayangan,
      });
      opsi.alat = 'teks';
      root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === 'teks'));
      if (kontrolKanvas?.muatFragmenKeFloating?.(frag)) {
        tutupModalAktif();
        segarkanOptBar();
        toast(tr('Teks ditempel — seret posisi lalu ketuk Tempel Permanen'));
      } else {
        toast(tr('Layer aktif sedang dikunci'));
      }
      return;
    }

    /* ── Fase 6 · P6.2: Event Modal Tilemap & Tileset ── */
    const tmUk = e.target.closest('[data-px-tm-uk]');
    if (tmUk && proyekAktif) {
      opsi.tileUkuran = Number(tmUk.dataset.pxTmUk) || 16;
      const res = ekstrakTilesetDariProyek(proyekAktif, opsi.tileUkuran);
      stTile.tiles = res.tiles;
      stTile.pilihIdx = 0;
      opsi.tileAktifBuf = res.tiles[0]?.data || null;
      segarkanModalDom();
      segarkanOptBar();
      kontrolKanvas?.segarkan();
      return;
    }
    if (e.target.closest('[data-px-tm-ekstrak]') && proyekAktif) {
      const res = ekstrakTilesetDariProyek(proyekAktif, opsi.tileUkuran);
      stTile.tiles = res.tiles;
      stTile.pilihIdx = 0;
      opsi.tileAktifBuf = res.tiles[0]?.data || null;
      segarkanModalDom();
      segarkanOptBar();
      toast(tr('{n} tile unik diekstrak dari kanvas', { n: res.tiles.length }));
      return;
    }
    const tmPilih = e.target.closest('[data-px-tm-pilih]');
    if (tmPilih) {
      const idx = Number(tmPilih.dataset.pxTmPilih) || 0;
      stTile.pilihIdx = idx;
      opsi.tileAktifBuf = stTile.tiles[idx]?.data || null;
      opsi.tileHapusMode = false;
      segarkanModalDom();
      return;
    }
    if (e.target.closest('[data-px-tm-rot]')) {
      opsi.tileRot = ((opsi.tileRot || 0) + 90) % 360;
      if (modalAktif === 'tilemap') segarkanModalDom();
      segarkanOptBar();
      return;
    }
    if (e.target.closest('[data-px-tm-pakai-alat]') && proyekAktif) {
      opsi.alat = 'tilemap';
      root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === 'tilemap'));
      tutupModalAktif();
      segarkanOptBar();
      kontrolKanvas?.segarkan();
      toast(tr('Mode Stempel Tile aktif — ketuk grid kanvas untuk menempel'));
      return;
    }
    if (e.target.closest('[data-px-tm-exp-png]') && proyekAktif) {
      const res = ekstrakTilesetDariProyek(proyekAktif, opsi.tileUkuran);
      if (!res.tiles.length) { toast(tr('Belum ada tile di kanvas')); return; }
      const { canvas } = buatKanvasTileset(res.tiles, opsi.tileUkuran);
      const blob = await new Promise(r => canvas.toBlob(b => r(b), 'image/png'));
      if (blob) {
        const slug = (proyekAktif.nama || 'tileset').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        await simpanBerkasPerangkat(`${slug}-tileset-${opsi.tileUkuran}px.png`, blob, 'image/png');
        toast(tr('Tileset PNG berhasil disimpan'));
      }
      return;
    }
    if (e.target.closest('[data-px-tm-exp-json]') && proyekAktif) {
      const slug = (proyekAktif.nama || 'tilemap').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const { json } = buatTilemapTiledJson(proyekAktif, opsi.tileUkuran, {
        namaTileset: `${slug}-tileset-${opsi.tileUkuran}px.png`,
      });
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      await simpanBerkasPerangkat(`${slug}-tilemap.tmj.json`, blob, 'application/json');
      toast(tr('Tilemap JSON (Tiled/Godot) berhasil disimpan'));
      return;
    }

    /* ── Fase 6 · P6.3: Event Modal Palette Remap & Indexed Color ── */
    const rmCak = e.target.closest('[data-px-rm-cak]');
    if (rmCak) { stRemap.cakupan = rmCak.dataset.pxRmCak; segarkanModalDom(); return; }
    const rmTab = e.target.closest('[data-px-rm-tab]');
    if (rmTab) { stRemap.tab = rmTab.dataset.pxRmTab; segarkanModalDom(); return; }
    const rmTgt = e.target.closest('[data-px-rm-target]');
    if (rmTgt) { stRemap.targetId = rmTgt.dataset.pxRmTarget; segarkanModalDom(); return; }
    const rmMode = e.target.closest('[data-px-rm-mode]');
    if (rmMode) { stRemap.mode = rmMode.dataset.pxRmMode; segarkanModalDom(); return; }
    const rmQ = e.target.closest('[data-px-rm-q]');
    if (rmQ) { stRemap.jumlah = Number(rmQ.dataset.pxRmQ) || 8; segarkanModalDom(); return; }
    if (e.target.closest('[data-px-rm-reset]')) { stRemap.peta = {}; segarkanModalDom(); return; }
    if (e.target.closest('[data-px-rm-ekstrak]') && proyekAktif) {
      const daftar = ekstrakPaletDariProyek(proyekAktif, { cakupan: stRemap.cakupan, maks: 32 }).map(w => w.hex);
      if (!daftar.length) { toast(tr('Kanvas masih kosong')); return; }
      proyekAktif.paletKustom = [...new Set([...daftar, ...(proyekAktif.paletKustom || [])])].slice(0, 64);
      segarkanDockDom();
      jadwalSimpan();
      toast(tr('{n} warna diekstrak ke Palet Proyek', { n: daftar.length }));
      return;
    }
    if (e.target.closest('[data-px-rm-ok-swap]') && proyekAktif) {
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      let n = 0;
      if (jalankanAksiStruktur(p => { n = terapkanPaletteSwap(p, stRemap.peta, { cakupan: stRemap.cakupan }); return n > 0; })) {
        stRemap.peta = {};
        tutupModalAktif();
        toast(tr('Swap warna selesai ({n} piksel diperbarui)', { n }));
      } else {
        toast(tr('Pilih minimal satu warna target yang berbeda'));
      }
      return;
    }
    if (e.target.closest('[data-px-rm-ok-palet]') && proyekAktif) {
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      let palHex = [];
      if (stRemap.targetId.startsWith('mood:')) {
        palHex = PRESET_SUASANA_PALET.find(x => x.id === stRemap.targetId.slice(5))?.warna || [];
      } else if (stRemap.targetId.startsWith('cur:')) {
        palHex = PALET_KURASI.find(x => x.id === stRemap.targetId.slice(4))?.warna || [];
      }
      let n = 0;
      if (jalankanAksiStruktur(p => {
        n = remapKePalet(p, palHex, { cakupan: stRemap.cakupan, mode: stRemap.mode, dither: stRemap.dither });
        return n > 0;
      })) {
        tutupModalAktif();
        toast(tr('Palette Remap selesai ({n} piksel diperbarui)', { n }));
      } else {
        toast(tr('Tidak ada piksel yang berubah'));
      }
      return;
    }
    if (e.target.closest('[data-px-rm-ok-quant]') && proyekAktif) {
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      let hasil = { paletHex: [], berubah: 0 };
      if (jalankanAksiStruktur(p => {
        hasil = kuantisasiWarnaProyek(p, stRemap.jumlah, { cakupan: stRemap.cakupan, dither: stRemap.dither });
        return hasil.berubah > 0;
      })) {
        tutupModalAktif();
        toast(tr('Warna diringkas ke {n} warna', { n: hasil.paletHex.length }));
      } else {
        toast(tr('Jumlah warna sudah sesuai target'));
      }
      return;
    }

    /* ── Fase 6 · P6.4: Event Modal Tween / Motion Trail + Ekspor WebP & WebM ── */
    if (e.target.closest('[data-px-tw-ok]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      let dibuat = 0;
      if (jalankanAksiStruktur(p => {
        dibuat = buatFrameTween(p, {
          jumlah: stTween.jumlah,
          dx: stTween.dx,
          dy: stTween.dy,
          sudut: stTween.sudut,
          alphaAwal: 100,
          alphaAkhir: stTween.alphaAkhir,
          easing: stTween.easing,
          jejak: stTween.jejak,
          warnaJejakHex: stTween.pakaiWarnaJejak ? stTween.warnaJejakHex : '',
        });
        return dibuat > 0;
      })) {
        opsi.timelineBuka = true;
        segarkanTimelineDom();
        tutupModalAktif();
        toast(tr('{n} frame Tween otomatis dibuat', { n: dibuat }));
      } else {
        toast(tr('Batas maksimum frame tercapai atau cel kosong'));
      }
      return;
    }
    if (e.target.closest('[data-px-tw-trail]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      let n = 0;
      if (jalankanAksiStruktur(p => {
        n = terapkanMotionTrail(p, {
          panjang: Math.max(1, stTween.jejak || 2),
          warnaHex: stTween.pakaiWarnaJejak ? stTween.warnaJejakHex : '',
        });
        return n > 0;
      })) {
        tutupModalAktif();
        toast(tr('Motion Trail diterapkan ke {n} frame', { n }));
      }
      return;
    }
    if (e.target.closest('[data-px-unduh-webp]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 8;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const { blob, ext } = await eksporWebpStiker(proyekAktif, { skala, latarHex });
      if (blob) {
        const slug = (proyekAktif.nama || 'pixel').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        await simpanBerkasPerangkat(`${slug}-stiker.${ext}`, blob, `image/${ext === 'png' ? 'png' : 'webp'}`);
        toast(tr('Stiker WebP berhasil disimpan'));
      }
      return;
    }
    if (e.target.closest('[data-px-unduh-webm]') && proyekAktif) {
      pemutar.berhenti();
      kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 8;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#11131a') : '#11131a';
      toast(tr('Merekam video WebM…'));
      try {
        const blob = await eksporWebmAnimasi(proyekAktif, { skala, latarHex, kecepatan: opsi.kecepatanPutar || 1 });
        const slug = (proyekAktif.nama || 'pixel').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        await simpanBerkasPerangkat(`${slug}-animasi.webm`, blob, 'video/webm');
        toast(tr('Video WebM berhasil disimpan'));
      } catch {
        toast(tr('Perangkat ini tidak mendukung ekspor WebM — gunakan GIF Animasi'));
      }
      return;
    }

    const selMode = e.target.closest('[data-px-selmode]');
    if (selMode) {
      opsi.modeSeleksi = selMode.dataset.pxSelmode;
      segarkanOptBar();
      return;
    }

    const selAct = e.target.closest('[data-px-sel-act]');
    if (selAct && proyekAktif) {
      const act = selAct.dataset.pxSelAct;
      if (act === 'komit') { kontrolKanvas?.komitFloating({ pertahankanSeleksi: false }); toast(tr('Seleksi diterapkan')); }
      else if (act === 'semua') kontrolKanvas?.pilihSemua();
      else if (act === 'inversi') kontrolKanvas?.inversiSeleksi();
      else if (act === 'batal') kontrolKanvas?.batalSeleksi();
      else if (act === 'salin' && kontrolKanvas?.salinSeleksi()) { toast(tr('Area seleksi disalin')); segarkanOptBar(); }
      else if (act === 'potong' && kontrolKanvas?.potongSeleksi()) { toast(tr('Area seleksi dipotong')); segarkanOptBar(); }
      else if (act === 'tempel' && kontrolKanvas?.tempelClipboard()) { toast(tr('Ditempel — seret untuk atur posisi')); }
      else if (act === 'hapus') kontrolKanvas?.hapusSeleksi();
      else if (act === 'pangkas') {
        const bb = kontrolKanvas?.bboxSeleksi();
        if (bb && jalankanAksiStruktur(p => pangkasKanvas(p, bb))) {
          kontrolKanvas?.batalSeleksi();
          opsi.simetriX = null;
          opsi.simetriY = null;
          kontrolKanvas?.fitLayar();
          toast(`${tr('Kanvas dipangkas')}: ${proyekAktif.lebar}×${proyekAktif.tinggi}`);
        }
      }
      return;
    }

    const bentuk = e.target.closest('[data-px-bentuk]');
    if (bentuk) { opsi.bentukKuas = bentuk.dataset.pxBentuk; segarkanOptBar(); return; }

    const tog = e.target.closest('[data-px-toggle]');
    if (tog) {
      const k = tog.dataset.pxToggle;
      opsi[k] = !opsi[k];
      root.querySelectorAll(`[data-px-toggle="${k}"]`).forEach(b => b.classList.toggle('on', !!opsi[k]));
      if (k === 'modePresisi') {
        const tb = document.getElementById('px-thumb-draw');
        if (tb) tb.hidden = !opsi.modePresisi;
        toast(opsi.modePresisi ? tr('Mode Kursor Presisi aktif — geser layar & ketuk tombol Gambar') : tr('Mode Sentuh Langsung aktif'));
      }
      if (k === 'tampilMini') {
        const mn = document.getElementById('px-mini');
        if (mn) mn.hidden = !opsi.tampilMini;
      }
      if (k === 'tiledMode' || k === 'isoGrid' || k === 'refTampil' || k === 'refDiAtas') {
        const topBtn = root.querySelector('[data-px-modal="tampilan"]');
        if (topBtn) topBtn.classList.toggle('on', opsi.simetri !== 'off' || opsi.tiledMode || opsi.isoGrid || !!refImgCache);
        if (modalAktif === 'tampilan') segarkanModalDom();
      }
      if (k === 'cekGrayscale' || k === 'cekSiluet' || k === 'cekCleanUp') {
        if (k === 'cekSiluet' && opsi.cekSiluet) {
          opsi.cekGrayscale = false;
          root.querySelectorAll('[data-px-toggle="cekGrayscale"]').forEach(b => b.classList.remove('on'));
        } else if (k === 'cekGrayscale' && opsi.cekGrayscale) {
          opsi.cekSiluet = false;
          root.querySelectorAll('[data-px-toggle="cekSiluet"]').forEach(b => b.classList.remove('on'));
        }
        const finBtn = root.querySelector('[data-px-modal="finishing"]');
        if (finBtn) finBtn.classList.toggle('on', opsi.cekGrayscale || opsi.cekSiluet || opsi.cekCleanUp);
      }
      if (k === 'liveLightAktif' || k === 'guideThirds' || k === 'guideGolden' || k === 'guideAnatomi' || k === 'guideSafe') {
        const gdBtn = root.querySelector('[data-px-modal="gamedev"]');
        if (gdBtn) gdBtn.classList.toggle('on', opsi.liveLightAktif || opsi.guideThirds || opsi.guideGolden || opsi.guideAnatomi || opsi.guideSafe || opsi.guidePersp > 0);
      }
      if (k === 'emberTutupCelah' || k === 'emberFillBehind' || k === 'emberPakaiRef' || k === 'smudgeDither') {
        segarkanOptBar();
      }
      if (k === 'onionAktif' || k === 'onionDiAtas' || k === 'onionLoop') {
        if (modalAktif === 'animasi') segarkanModalDom();
        if (opsi.timelineBuka) segarkanTimelineDom();
      }
      if (k === 'pixelPerfect' || k === 'isiBentuk' || k === 'emberGlobal' || k === 'ditherTransparan' || k === 'shadingHueShift' || k === 'tiledMode') {
        segarkanOptBar();
      }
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

    if (e.target.closest('[data-px-mini-scale]')) {
      kontrolKanvas?.gantiSkalaMini();
      return;
    }

    /* Dock Tab (Warna & Palet / Layer) */
    const dockTab = e.target.closest('[data-px-dock-tab]');
    if (dockTab) {
      tabDockAktif = dockTab.dataset.pxDockTab;
      segarkanDockDom();
      return;
    }
    const bukaDock = e.target.closest('[data-px-buka-dock]');
    if (bukaDock) {
      const targetTab = bukaDock.dataset.pxBukaDock;
      if (panelPaletMobileBuka && tabDockAktif === targetTab) {
        panelPaletMobileBuka = false;
      } else {
        tabDockAktif = targetTab;
        panelPaletMobileBuka = true;
      }
      segarkanDockDom();
      root.querySelector('.px-ws')?.classList.toggle('pal-open', panelPaletMobileBuka);
      return;
    }
    if (e.target.closest('[data-px-tutup-pal]')) {
      panelPaletMobileBuka = false;
      root.querySelector('.px-ws')?.classList.remove('pal-open');
      return;
    }

    /* ── Fase 2: Event Panel Multi-Layer ── */
    const lTampil = e.target.closest('[data-px-l-tampil]');
    if (lTampil && proyekAktif) {
      e.stopPropagation();
      const idx = Number(lTampil.dataset.pxLTampil);
      jalankanAksiStruktur(p => { if (!p.layer[idx]) return false; p.layer[idx].tampil = !p.layer[idx].tampil; return true; });
      return;
    }
    const lKunci = e.target.closest('[data-px-l-kunci]');
    if (lKunci && proyekAktif) {
      e.stopPropagation();
      const idx = Number(lKunci.dataset.pxLKunci);
      jalankanAksiStruktur(p => { if (!p.layer[idx]) return false; p.layer[idx].kunci = !p.layer[idx].kunci; return true; });
      return;
    }
    const lPilih = e.target.closest('[data-px-l-pilih]');
    if (lPilih && proyekAktif) {
      const idx = Number(lPilih.dataset.pxLPilih);
      if (idx >= 0 && idx < proyekAktif.layer.length && idx !== proyekAktif.layerAktif) {
        kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
        proyekAktif.layerAktif = idx;
        segarkanDockDom();
        segarkanTimelineDom();
      }
      return;
    }
    const lAct = e.target.closest('[data-px-l-act]');
    if (lAct && proyekAktif) {
      const act = lAct.dataset.pxLAct;
      const idx = proyekAktif.layerAktif;
      if (act === 'tambah') {
        if (jalankanAksiStruktur(p => !!tambahLayer(p))) toast(tr('Layer baru ditambahkan'));
      } else if (act === 'tambah-grup') {
        if (jalankanAksiStruktur(p => !!tambahGroupLayer(p))) toast(tr('Grup layer ditambahkan'));
      } else if (act === 'tambah-adj') {
        if (jalankanAksiStruktur(p => !!tambahAdjustmentLayer(p, { jenis: 'hue', nilai: 25, gamma: 1.15 }))) toast(tr('Adjustment Layer ditambahkan'));
      } else if (act === 'duplikat') {
        if (jalankanAksiStruktur(p => !!duplikatLayer(p, idx))) toast(tr('Layer diduplikat'));
      } else if (act === 'hapus') {
        if (jalankanAksiStruktur(p => hapusLayer(p, idx))) toast(tr('Layer dihapus'));
      } else if (act === 'gabung') {
        if (jalankanAksiStruktur(p => gabungKeBawah(p, idx))) toast(tr('Layer digabung ke bawah'));
      } else if (act === 'naik') {
        jalankanAksiStruktur(p => geserUrutanLayer(p, idx, idx + 1));
      } else if (act === 'turun') {
        jalankanAksiStruktur(p => geserUrutanLayer(p, idx, idx - 1));
      } else if (act === 'alpha-lock') {
        jalankanAksiStruktur(p => { p.layer[idx].alphaLock = !p.layer[idx].alphaLock; return true; });
      } else if (act === 'clipping' && idx > 0) {
        jalankanAksiStruktur(p => { p.layer[idx].clipping = !p.layer[idx].clipping; return true; });
      } else if (act === 'reference') {
        jalankanAksiStruktur(p => { p.layer[idx].isReference = !p.layer[idx].isReference; return true; });
        toast(proyekAktif.layer[idx]?.isReference ? tr('Ditandai sebagai Layer Referensi Smart Bucket') : tr('Tanda Referensi dilepas'));
      }
      return;
    }
    const lCol = e.target.closest('[data-px-l-collapse]');
    if (lCol && proyekAktif) {
      const i = Number(lCol.dataset.pxLCollapse);
      if (proyekAktif.layer[i]) {
        proyekAktif.layer[i].collapsed = !proyekAktif.layer[i].collapsed;
        segarkanDockDom();
      }
      return;
    }
    const lFx = e.target.closest('[data-px-l-fx]');
    if (lFx && proyekAktif) {
      const kind = lFx.dataset.pxLFx;
      const idx = proyekAktif.layerAktif;
      jalankanAksiStruktur(p => {
        const l = p.layer[idx];
        if (!l || (l.jenis && l.jenis !== 'pixel')) return false;
        const fx = l.fx ? { ...l.fx } : {};
        if (fx[kind]) delete fx[kind];
        else if (kind === 'outline') fx.outline = { warna: u32KeHex(opsi.warnaSekunder), arah: 4 };
        else if (kind === 'shadow') fx.shadow = { dx: 1, dy: 2, warna: '#0c0e16', opacity: 0.55 };
        else if (kind === 'glow') fx.glow = { warna: u32KeHex(opsi.warnaPrimer), radius: 2, kekuatan: 0.65 };
        l.fx = Object.keys(fx).length ? fx : null;
        return true;
      });
      return;
    }
    if (e.target.closest('[data-px-l-fx-arah]') && proyekAktif) {
      const idx = proyekAktif.layerAktif;
      jalankanAksiStruktur(p => {
        const l = p.layer[idx];
        if (!l?.fx?.outline) return false;
        l.fx = { ...l.fx, outline: { ...l.fx.outline, arah: l.fx.outline.arah === 8 ? 4 : 8 } };
        return true;
      });
      return;
    }

    /* Event Palet Warna */
    if (e.target.closest('[data-px-tukar]')) {
      const tmp = opsi.warnaPrimer;
      opsi.warnaPrimer = opsi.warnaSekunder;
      opsi.warnaSekunder = tmp;
      segarkanDockDom();
      return;
    }

    const pilihHex = e.target.closest('[data-px-pilih-hex]');
    if (pilihHex) {
      opsi.warnaPrimer = hexKeU32(pilihHex.dataset.pxPilihHex);
      catatWarnaBaru(opsi.warnaPrimer);
      segarkanDockDom();
      return;
    }

    if (e.target.closest('[data-px-tambah-kustom]') && proyekAktif) {
      const hx = u32KeHex(opsi.warnaPrimer, false);
      if (!proyekAktif.paletKustom.includes(hx)) {
        proyekAktif.paletKustom.push(hx);
        segarkanDockDom();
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
      await simpanBerkasPerangkat(`${proyekAktif.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'palet'}.gpl`, teks, 'text/plain;charset=utf-8');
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
    if (e.target.id === 'px-rot-deg') {
      const v = document.getElementById('px-rot-val');
      if (v) v.textContent = `${e.target.value}°`;
      return;
    }
    if (e.target.id === 'px-scl-pct') {
      const v = document.getElementById('px-scl-val');
      if (v) v.textContent = `${e.target.value}%`;
      return;
    }
    /* Slider Fase 3: Simetri, Referensi, Shadow, HSB, Dither, Shading */
    if (e.target.id === 'px-sim-x' || e.target.id === 'px-sim-y') {
      if (e.target.id === 'px-sim-x') opsi.simetriX = Number(e.target.value);
      else opsi.simetriY = Number(e.target.value);
      const xy = document.getElementById('px-sim-xy');
      if (xy && proyekAktif) {
        const sx = Number.isFinite(opsi.simetriX) ? opsi.simetriX : proyekAktif.lebar / 2;
        const sy = Number.isFinite(opsi.simetriY) ? opsi.simetriY : proyekAktif.tinggi / 2;
        xy.textContent = `${sx}, ${sy}`;
      }
      kontrolKanvas?.segarkan();
      return;
    }
    if (e.target.id === 'px-sim-seg') {
      opsi.simetriSegmen = Number(e.target.value) || 6;
      const v = document.getElementById('px-sim-seg-v');
      if (v) v.textContent = String(opsi.simetriSegmen);
      kontrolKanvas?.segarkan();
      return;
    }
    if (e.target.id === 'px-ref-op') {
      opsi.refOpacity = Number(e.target.value) || 45;
      const v = document.getElementById('px-ref-op-v');
      if (v) v.textContent = `${opsi.refOpacity}%`;
      kontrolKanvas?.segarkan();
      return;
    }
    if (e.target.id === 'px-sh-dx') {
      const v = document.getElementById('px-shx-v');
      if (v) v.textContent = e.target.value;
      return;
    }
    if (e.target.id === 'px-sh-dy') {
      const v = document.getElementById('px-shy-v');
      if (v) v.textContent = e.target.value;
      return;
    }
    if (e.target.id === 'px-hsb-h') { const v = document.getElementById('px-hsb-hv'); if (v) v.textContent = `${e.target.value}°`; return; }
    if (e.target.id === 'px-hsb-s') { const v = document.getElementById('px-hsb-sv'); if (v) v.textContent = `${e.target.value}%`; return; }
    if (e.target.id === 'px-hsb-b') { const v = document.getElementById('px-hsb-bv'); if (v) v.textContent = `${e.target.value}%`; return; }

    /* Slider Fase 5: Pixelate Foto */
    if (e.target.id === 'px-pix-kon') { pixOpsi.kontras = Number(e.target.value) || 0; const v = document.getElementById('px-pix-kon-v'); if (v) v.textContent = String(pixOpsi.kontras); renderPratinjauPixelate(); return; }
    if (e.target.id === 'px-pix-sat') { pixOpsi.saturasi = Number(e.target.value) || 0; const v = document.getElementById('px-pix-sat-v'); if (v) v.textContent = String(pixOpsi.saturasi); renderPratinjauPixelate(); return; }
    if (e.target.id === 'px-pix-w') { pixOpsi.lebar = Number(e.target.value) || 48; renderPratinjauPixelate(); return; }
    if (e.target.id === 'px-pix-h') { pixOpsi.tinggi = Number(e.target.value) || 48; renderPratinjauPixelate(); return; }

    /* Slider & Color Fase 7: Finishing, Levels, Curves, Balance, Post-FX */
    if (e.target.id === 'px-f7-kekuatan') { stF7.kekuatan = Number(e.target.value) || 55; const v = document.getElementById('px-f7-kek-v'); if (v) v.textContent = `${stF7.kekuatan}%`; renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-radius') { stF7.radius = Number(e.target.value) || 2; const v = document.getElementById('px-f7-rad-v'); if (v) v.textContent = `${stF7.radius}px`; return; }
    if (e.target.id === 'px-f7-col') { stF7.warnaFxHex = e.target.value; return; }
    if (e.target.id === 'px-f7-col2') { stF7.warnaFx2Hex = e.target.value; return; }
    if (e.target.id === 'px-f7-lvl-ib') { stF7.lvlInBlack = Number(e.target.value) || 0; const v = document.getElementById('px-f7-lvl-ib-v'); if (v) v.textContent = String(stF7.lvlInBlack); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-lvl-gm') { stF7.lvlGamma = (Number(e.target.value) || 100) / 100; const v = document.getElementById('px-f7-lvl-gm-v'); if (v) v.textContent = stF7.lvlGamma.toFixed(2); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-lvl-iw') { stF7.lvlInWhite = Number(e.target.value) || 255; const v = document.getElementById('px-f7-lvl-iw-v'); if (v) v.textContent = String(stF7.lvlInWhite); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-lvl-ob') { stF7.lvlOutBlack = Number(e.target.value) || 0; const v = document.getElementById('px-f7-lvl-ob-v'); if (v) v.textContent = String(stF7.lvlOutBlack); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-lvl-ow') { stF7.lvlOutWhite = Number(e.target.value) || 255; const v = document.getElementById('px-f7-lvl-ow-v'); if (v) v.textContent = String(stF7.lvlOutWhite); renderPratinjauF7(); return; }
    if (e.target.matches('[data-px-f7-cv]')) {
      const idx = Number(e.target.dataset.pxF7Cv);
      stF7.kurvaPreset = 'kustom';
      stF7.kurvaTitik[idx] = Number(e.target.value) || 0;
      const v = document.getElementById(`px-f7-cv-v${idx}`);
      if (v) v.textContent = String(stF7.kurvaTitik[idx]);
      const cw = document.getElementById('px-f7-curve-wrap');
      if (cw) cw.innerHTML = renderKurvaSvg(stF7.kurvaTitik);
      renderPratinjauF7();
      return;
    }
    if (e.target.id === 'px-f7-bsr') { stF7.balShR = Number(e.target.value) || 0; const v = document.getElementById('px-f7-bsr-v'); if (v) v.textContent = String(stF7.balShR); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-bsb') { stF7.balShB = Number(e.target.value) || 0; const v = document.getElementById('px-f7-bsb-v'); if (v) v.textContent = String(stF7.balShB); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-bmr') { stF7.balMidR = Number(e.target.value) || 0; const v = document.getElementById('px-f7-bmr-v'); if (v) v.textContent = String(stF7.balMidR); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-bmg') { stF7.balMidG = Number(e.target.value) || 0; const v = document.getElementById('px-f7-bmg-v'); if (v) v.textContent = String(stF7.balMidG); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-bhr') { stF7.balHiR = Number(e.target.value) || 0; const v = document.getElementById('px-f7-bhr-v'); if (v) v.textContent = String(stF7.balHiR); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-bhb') { stF7.balHiB = Number(e.target.value) || 0; const v = document.getElementById('px-f7-bhb-v'); if (v) v.textContent = String(stF7.balHiB); renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-bl-t') { stF7.bloomThr = Number(e.target.value) || 185; const v = document.getElementById('px-f7-bl-tv'); if (v) v.textContent = String(stF7.bloomThr); return; }
    if (e.target.id === 'px-f7-ca-dx') { stF7.caDx = Number(e.target.value) || 1; const v = document.getElementById('px-f7-ca-dxv'); if (v) v.textContent = `${stF7.caDx}px`; return; }
    if (e.target.id === 'px-f7-pos-l') { stF7.postLevel = Number(e.target.value) || 4; const v = document.getElementById('px-f7-pos-lv'); if (v) v.textContent = String(stF7.postLevel); return; }
    if (e.target.id === 'px-f7-thr-v') { stF7.thrVal = Number(e.target.value) || 128; const v = document.getElementById('px-f7-thr-vv'); if (v) v.textContent = String(stF7.thrVal); return; }

    /* Input Fase 9: Pro Pipeline, Animasi, Font & Command Palette */
    if (e.target.id === 'px-cmd-inp') {
      stF9.cmdQuery = e.target.value;
      const list = root.querySelector('.px-cmd-list');
      if (list) {
        const tmp = document.createElement('div');
        tmp.innerHTML = renderCommandPalettePx(stF9.cmdQuery);
        const baru = tmp.querySelector('.px-cmd-list');
        if (baru) list.replaceWith(baru);
      }
      return;
    }
    if (e.target.id === 'px-f9-nf') { stF9.jmlFrame = Number(e.target.value) || 4; const v = document.getElementById('px-f9-nf-v'); if (v) v.textContent = String(stF9.jmlFrame); return; }
    if (e.target.id === 'px-f9-amp') { stF9.amp = (Number(e.target.value) || 16) / 10; const v = document.getElementById('px-f9-amp-v'); if (v) v.textContent = stF9.amp.toFixed(1); return; }
    if (e.target.id === 'px-f9-fnama') { stF9.fontNama = e.target.value; return; }
    if (e.target.id === 'px-f9-fchar') {
      const c = (e.target.value || 'A').slice(0, 1);
      stF9.fontChar = c;
      stF9.fontGrid = stF9.fontAktifObj?.glifs?.[c]?.slice() || [0, 0, 0, 0, 0, 0, 0];
      segarkanModalDom();
      return;
    }
    if (e.target.id === 'px-f9-bpm') { stF9.bpm = Math.max(40, Math.min(300, Number(e.target.value) || 120)); return; }
    if (e.target.id === 'px-f11-vf') { stF11.vfxFrames = Number(e.target.value) || 6; const v = document.getElementById('px-f11-vf-v'); if (v) v.textContent = String(stF11.vfxFrames); renderPratinjauVfxModal(); return; }
    if (e.target.id === 'px-f11-vd') { stF11.vfxPadat = Number(e.target.value) || 22; const v = document.getElementById('px-f11-vd-v'); if (v) v.textContent = String(stF11.vfxPadat); renderPratinjauVfxModal(); return; }
    if (e.target.id === 'px-f11-vu') { stF11.vfxUkuran = Number(e.target.value) || 1; const v = document.getElementById('px-f11-vu-v'); if (v) v.textContent = `${stF11.vfxUkuran}px`; renderPratinjauVfxModal(); return; }
    if (e.target.id === 'px-f11-vm') { stF11.vfxDurasi = Number(e.target.value) || 85; const v = document.getElementById('px-f11-vm-v'); if (v) v.textContent = `${stF11.vfxDurasi}ms`; mulaiPratinjauModalF11(); return; }
    if (e.target.id === 'px-f11-vseed') { stF11.vfxSeed = Math.max(1, Number(e.target.value) || 1); renderPratinjauVfxModal(); return; }
    if (e.target.id === 'px-f11-cms') { stF11.cycleMs = Number(e.target.value) || 120; const v = document.getElementById('px-f11-cms-v'); if (v) v.textContent = `${stF11.cycleMs}ms`; if (opsi.cycleAktif) mulaiCycleLive(); return; }
    if (e.target.id === 'px-f11-tl-scrub') { stF11.tlIdx = Number(e.target.value) || 0; renderPratinjauTlModal(); return; }
    if (e.target.id === 'px-f12-rf') { stF12.rigFrames = Number(e.target.value) || 6; const v = document.getElementById('px-f12-rf-v'); if (v) v.textContent = String(stF12.rigFrames); renderPratinjauRigModal(); return; }
    if (e.target.id === 'px-f12-rm') { stF12.rigDurasi = Number(e.target.value) || 100; const v = document.getElementById('px-f12-rm-v'); if (v) v.textContent = `${stF12.rigDurasi}ms`; mulaiPratinjauModalF12(); return; }
    if (e.target.matches('[data-px-f12-bang]') && proyekAktif) {
      const id = e.target.dataset.pxF12Bang;
      const val = Number(e.target.value) || 0;
      const rig = normalisasiRig(proyekAktif);
      const b = rig.bones.find(x => x.id === id);
      if (b) {
        b.sudut = val;
        stF12.rigPreset = 'rest';
        const lbl = document.querySelector(`[data-px-f12-bv="${id}"]`);
        if (lbl) lbl.textContent = `${val}°`;
        renderPratinjauRigModal();
        jadwalSimpan();
      }
      return;
    }
    if (e.target.id === 'px-f12-sc') { stF12.stageSkala = Number(e.target.value) || 2; stageState.skala = stF12.stageSkala; const v = document.getElementById('px-f12-sc-v'); if (v) v.textContent = `${stF12.stageSkala}×`; return; }
    if (e.target.id === 'px-f12-spd') { stF12.stageSpeed = Number(e.target.value) || 135; stageState.speed = stF12.stageSpeed; const v = document.getElementById('px-f12-spd-v'); if (v) v.textContent = String(stF12.stageSpeed); return; }
    if (e.target.id === 'px-f12-pbg') { stF12.stageBg = (Number(e.target.value) || 0) / 100; stageState.parallaxBg = stF12.stageBg; const v = document.getElementById('px-f12-pbg-v'); if (v) v.textContent = `${stF12.stageBg.toFixed(2)}×`; return; }
    if (e.target.id === 'px-f12-pmid') { stF12.stageMid = (Number(e.target.value) || 0) / 100; stageState.parallaxMid = stF12.stageMid; const v = document.getElementById('px-f12-pmid-v'); if (v) v.textContent = `${stF12.stageMid.toFixed(2)}×`; return; }
    if (e.target.id === 'px-f13-sk') { stF13.skala = Number(e.target.value) || 4; const v = document.getElementById('px-f13-sk-v'); if (v) v.textContent = String(stF13.skala); renderPratinjauTexModal(); return; }
    if (e.target.id === 'px-f13-seed') { stF13.seed = Math.max(1, Number(e.target.value) || 1); renderPratinjauTexModal(); return; }
    if (e.target.id === 'px-f13-irz') { stF13.refZoom = Math.max(1, Math.min(4, (Number(e.target.value) || 10) / 10)); const v = document.getElementById('px-f13-irz-v'); if (v) v.textContent = `${stF13.refZoom.toFixed(1)}×`; gambarRefInspector(); return; }
    if (e.target.id === 'px-f13-mood') { stF13.moodQuery = e.target.value; return; }
    if (e.target.matches('[data-px-f12-slot]') && proyekAktif) {
      const idx = Number(e.target.dataset.pxF12Slot);
      if (ubahWarnaSlotIndeks(proyekAktif, idx, e.target.value)) {
        kontrolKanvas?.segarkan();
        segarkanDockDom();
        segarkanTimelineDom();
        jadwalSimpan();
      }
      return;
    }
    if (['px-f9-pivx', 'px-f9-pivy', 'px-f9-nsl', 'px-f9-nsr', 'px-f9-nst', 'px-f9-nsb'].includes(e.target.id) && proyekAktif) {
      normalisasiMetaProyek(proyekAktif);
      const val = Math.max(0, Number(e.target.value) || 0);
      if (e.target.id === 'px-f9-pivx') proyekAktif.pivot.x = val;
      if (e.target.id === 'px-f9-pivy') proyekAktif.pivot.y = val;
      if (e.target.id === 'px-f9-nsl') proyekAktif.nineSlice.l = val;
      if (e.target.id === 'px-f9-nsr') proyekAktif.nineSlice.r = val;
      if (e.target.id === 'px-f9-nst') proyekAktif.nineSlice.t = val;
      if (e.target.id === 'px-f9-nsb') proyekAktif.nineSlice.b = val;
      opsi.tampilPivotHitbox = true;
      segarkanTombolProTopbar();
      kontrolKanvas?.segarkan();
      jadwalSimpan();
      return;
    }

    /* Slider & Kontrol Fase 8: Relight, PBR, Tile Pro, BG & Optbar */
    if (e.target.id === 'px-f8-sudut') { stF8.sudut = Number(e.target.value) || 0; opsi.liveLightSudut = stF8.sudut; const v = document.getElementById('px-f8-sudut-v'); if (v) v.textContent = `${stF8.sudut}°`; renderPratinjauF8(); kontrolKanvas?.segarkan(); return; }
    if (e.target.id === 'px-f8-elev') { stF8.elevasi = Number(e.target.value) || 45; opsi.liveLightElev = stF8.elevasi; const v = document.getElementById('px-f8-elev-v'); if (v) v.textContent = `${stF8.elevasi}°`; renderPratinjauF8(); kontrolKanvas?.segarkan(); return; }
    if (e.target.id === 'px-f8-kek') { stF8.kekuatan = Number(e.target.value) || 58; const v = document.getElementById('px-f8-kek-v'); if (v) v.textContent = `${stF8.kekuatan}%`; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-nstr') { stF8.normalStr = (Number(e.target.value) || 26) / 10; opsi.liveLightNormalStr = stF8.normalStr; const v = document.getElementById('px-f8-nstr-v'); if (v) v.textContent = stF8.normalStr.toFixed(1); kontrolKanvas?.setNormalCacheDirty?.(); renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-ethr') { stF8.emisThr = Number(e.target.value) || 185; const v = document.getElementById('px-f8-ethr-v'); if (v) v.textContent = String(stF8.emisThr); renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-tlebar') { stF8.tileBlendW = Number(e.target.value) || 4; const v = document.getElementById('px-f8-tlebar-v'); if (v) v.textContent = `${stF8.tileBlendW}px`; return; }
    if (e.target.id === 'px-f8-acol') { stF8.autoTepiHex = e.target.value; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-atbl') { stF8.autoTebal = Number(e.target.value) || 2; const v = document.getElementById('px-f8-atbl-v'); if (v) v.textContent = `${stF8.autoTebal}px`; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-bgtol') { stF8.bgTol = Number(e.target.value) || 0; const v = document.getElementById('px-f8-bgtol-v'); if (v) v.textContent = String(stF8.bgTol); renderPratinjauF8(); return; }
    if (e.target.matches('[data-px-lazy]')) { opsi.lazyRadius = Number(e.target.value) || 0; const v = document.getElementById('px-lz-v'); if (v) v.textContent = String(opsi.lazyRadius); return; }
    if (e.target.matches('[data-px-spr-dens]')) { opsi.sprayKepadatan = Number(e.target.value) || 30; const v = document.getElementById('px-spr-v'); if (v) v.textContent = `${opsi.sprayKepadatan}%`; return; }
    if (e.target.matches('[data-px-smg-kek]')) { opsi.smudgeKekuatan = Number(e.target.value) || 55; const v = document.getElementById('px-smg-v'); if (v) v.textContent = `${opsi.smudgeKekuatan}%`; return; }
    if (e.target.matches('[data-px-l-adj-val]') && proyekAktif) {
      const l = proyekAktif.layer[proyekAktif.layerAktif];
      if (!l || l.jenis !== 'adjust' || !l.adjust) return;
      const val = Number(e.target.value) || 0;
      const lbl = root.querySelector('[data-px-l-adj-v]');
      if (l.adjust.jenis === 'levels') { l.adjust.gamma = val / 100; if (lbl) lbl.textContent = l.adjust.gamma.toFixed(2); }
      else { l.adjust.nilai = val; if (lbl) lbl.textContent = String(Math.round(val)); }
      kontrolKanvas?.segarkan();
      jadwalSimpan();
      return;
    }
    /* Fase 10: Kontrol warna/offset/radius FX layer live + edit Hitbox */
    if (e.target.matches('[data-px-l-fx-col]') && proyekAktif) {
      const kind = e.target.dataset.pxLFxCol;
      const l = proyekAktif.layer[proyekAktif.layerAktif];
      if (!l?.fx?.[kind]) return;
      l.fx = { ...l.fx, [kind]: { ...l.fx[kind], warna: e.target.value } };
      kontrolKanvas?.segarkan();
      jadwalSimpan();
      return;
    }
    if (e.target.matches('[data-px-l-fx-sh]') && proyekAktif) {
      const key = e.target.dataset.pxLFxSh;
      const l = proyekAktif.layer[proyekAktif.layerAktif];
      if (!l?.fx?.shadow) return;
      l.fx = { ...l.fx, shadow: { ...l.fx.shadow, [key]: Math.max(-8, Math.min(8, Math.round(Number(e.target.value) || 0))) } };
      kontrolKanvas?.segarkan();
      jadwalSimpan();
      return;
    }
    if (e.target.matches('[data-px-l-fx-rad]') && proyekAktif) {
      const l = proyekAktif.layer[proyekAktif.layerAktif];
      if (!l?.fx?.glow) return;
      l.fx = { ...l.fx, glow: { ...l.fx.glow, radius: Math.max(1, Math.min(4, Math.round(Number(e.target.value) || 2))) } };
      kontrolKanvas?.segarkan();
      jadwalSimpan();
      return;
    }
    if (e.target.matches('[data-px-f9-hb-nama]') && proyekAktif) {
      normalisasiMetaProyek(proyekAktif);
      const i = Number(e.target.dataset.pxF9HbNama);
      if (proyekAktif.hitboxes[i]) {
        proyekAktif.hitboxes[i].nama = String(e.target.value || '').slice(0, 20);
        jadwalSimpan();
      }
      return;
    }
    if (e.target.matches('[data-px-f9-hb-n]') && proyekAktif) {
      normalisasiMetaProyek(proyekAktif);
      const [iStr, key] = e.target.dataset.pxF9HbN.split(':');
      const hb = proyekAktif.hitboxes[Number(iStr)];
      if (hb && ['x', 'y', 'w', 'h'].includes(key)) {
        const minV = (key === 'w' || key === 'h') ? 1 : 0;
        hb[key] = Math.max(minV, Math.round(Number(e.target.value) || 0));
        opsi.tampilPivotHitbox = true;
        kontrolKanvas?.segarkan();
        jadwalSimpan();
      }
      return;
    }

    /* Slider Fase 4: Onion Skinning & Durasi Frame */
    if (e.target.id === 'px-on-seb') { opsi.onionSebelum = Number(e.target.value) || 0; const v = document.getElementById('px-on-seb-v'); if (v) v.textContent = String(opsi.onionSebelum); kontrolKanvas?.segarkan(); return; }
    if (e.target.id === 'px-on-ses') { opsi.onionSesudah = Number(e.target.value) || 0; const v = document.getElementById('px-on-ses-v'); if (v) v.textContent = String(opsi.onionSesudah); kontrolKanvas?.segarkan(); return; }
    if (e.target.id === 'px-on-op') { opsi.onionOpasitas = Number(e.target.value) || 38; const v = document.getElementById('px-on-op-v'); if (v) v.textContent = `${opsi.onionOpasitas}%`; kontrolKanvas?.segarkan(); return; }
    if (e.target.matches('[data-px-tl-dur]') && proyekAktif) {
      aturDurasiFrame(proyekAktif, proyekAktif.frameAktif, e.target.value);
      const dur = proyekAktif.frame[proyekAktif.frameAktif].durasi;
      const fh = root.querySelector(`[data-px-tl-f="${proyekAktif.frameAktif}"] span`);
      if (fh) fh.textContent = `${dur}ms`;
      const lbl = e.target.parentElement?.querySelector('span');
      if (lbl) lbl.textContent = `ms · ${Math.max(1, Math.round(1000 / dur))}fps`;
      jadwalSimpan();
      return;
    }

    if (e.target.matches('[data-px-dither-dens]')) {
      opsi.ditherDensitas = Number(e.target.value) || 50;
      const b = e.target.parentElement?.querySelector('b');
      if (b) b.textContent = `${opsi.ditherDensitas}%`;
      return;
    }
    if (e.target.matches('[data-px-sh-kek]')) {
      opsi.shadingKekuatan = Number(e.target.value) || 14;
      const b = e.target.parentElement?.querySelector('b');
      if (b) b.textContent = `${opsi.shadingKekuatan}%`;
      return;
    }
    if (e.target.matches('[data-px-l-opacity]') && proyekAktif) {
      const l = proyekAktif.layer[proyekAktif.layerAktif];
      if (!l) return;
      const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
      l.opacity = pct / 100;
      const b = root.querySelector('[data-px-l-op-val]');
      if (b) b.textContent = `${pct}%`;
      const metaEl = root.querySelector(`[data-px-l-pilih="${proyekAktif.layerAktif}"] .px-lyr-meta`);
      if (metaEl) {
        const parts = [];
        if (l.blend && l.blend !== 'normal') parts.push(l.blend);
        if (pct < 100) parts.push(`${pct}%`);
        if (l.alphaLock) parts.push('α');
        if (l.clipping && proyekAktif.layerAktif > 0) parts.push('Clip');
        metaEl.textContent = parts.length ? parts.join(' · ') : tr('Normal · 100%');
      }
      kontrolKanvas?.segarkan();
      jadwalSimpan();
      return;
    }
    if (e.target.matches('[data-px-l-rename]') && proyekAktif) {
      const l = proyekAktif.layer[proyekAktif.layerAktif];
      if (!l) return;
      l.nama = e.target.value.trim() || `Layer ${proyekAktif.layerAktif + 1}`;
      const rowName = root.querySelector(`[data-px-l-pilih="${proyekAktif.layerAktif}"] .px-lyr-name`);
      if (rowName) rowName.textContent = l.nama;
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
      const rgb = hsvKeRgb(h, s > 0.02 ? s : 0.75, v > 0.05 ? v : 0.85);
      opsi.warnaPrimer = rgbaKeU32(rgb.r, rgb.g, rgb.b, cur.a || 255);
      /* Update in-place agar slider Hue tidak dihancurkan saat sedang diseret! */
      perbaruiWarnaInPlace(opsi.warnaPrimer, { hueOverride: h });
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
      const sw = root.querySelector('.px-sw-main');
      if (sw) sw.style.background = u32KeHex(opsi.warnaPrimer, true);
      return;
    }
    if (e.target.matches('[data-px-hex]')) {
      const val = e.target.value.trim();
      if (/^#?[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(val)) {
        opsi.warnaPrimer = hexKeU32(val);
        perbaruiWarnaInPlace(opsi.warnaPrimer, { skipHex: true });
      }
      return;
    }

    /* Fase 6: Input live Modal Teks, Remap, & Tween */
    if (e.target.id === 'px-txt-in') { stTeks.teks = e.target.value; renderPratinjauTeks(); return; }
    if (e.target.id === 'px-txt-skala') {
      stTeks.skala = Number(e.target.value) || 1;
      const b = document.getElementById('px-txt-skala-v'); if (b) b.textContent = `${stTeks.skala}×`;
      renderPratinjauTeks(); return;
    }
    if (e.target.id === 'px-txt-sp') {
      stTeks.jarakHuruf = Number(e.target.value) || 0;
      const b = document.getElementById('px-txt-sp-v'); if (b) b.textContent = `${stTeks.jarakHuruf}px`;
      renderPratinjauTeks(); return;
    }
    if (e.target.id === 'px-txt-lh') {
      stTeks.jarakBaris = Number(e.target.value) || 1;
      const b = document.getElementById('px-txt-lh-v'); if (b) b.textContent = `${stTeks.jarakBaris}px`;
      renderPratinjauTeks(); return;
    }
    if (e.target.id === 'px-txt-out-c') { stTeks.outlineHex = e.target.value; renderPratinjauTeks(); return; }
    if (e.target.matches('[data-px-rm-c]')) {
      stRemap.peta[e.target.dataset.pxRmC] = e.target.value;
      e.target.closest('.px-rm-row')?.classList.toggle('chg', e.target.value.toLowerCase() !== e.target.dataset.pxRmC.toLowerCase());
      return;
    }
    if (e.target.id === 'px-tw-n') { stTween.jumlah = Number(e.target.value) || 1; const b = document.getElementById('px-tw-n-v'); if (b) b.textContent = `${stTween.jumlah}F`; return; }
    if (e.target.id === 'px-tw-dx') { stTween.dx = Number(e.target.value) || 0; const b = document.getElementById('px-tw-dx-v'); if (b) b.textContent = `${stTween.dx}px`; return; }
    if (e.target.id === 'px-tw-dy') { stTween.dy = Number(e.target.value) || 0; const b = document.getElementById('px-tw-dy-v'); if (b) b.textContent = `${stTween.dy}px`; return; }
    if (e.target.id === 'px-tw-rot') { stTween.sudut = Number(e.target.value) || 0; const b = document.getElementById('px-tw-rot-v'); if (b) b.textContent = `${stTween.sudut}°`; return; }
    if (e.target.id === 'px-tw-a1') { stTween.alphaAkhir = Number(e.target.value) || 0; const b = document.getElementById('px-tw-a1-v'); if (b) b.textContent = `${stTween.alphaAkhir}%`; return; }
    if (e.target.id === 'px-tw-tint-c') { stTween.warnaJejakHex = e.target.value; return; }
  });

  document.addEventListener('change', async e => {
    const root = document.getElementById('px-root');
    if (!root || !root.contains(e.target)) return;

    if (e.target.matches('[data-px-hue]') || e.target.matches('[data-px-hex]')) {
      catatWarnaBaru(opsi.warnaPrimer);
      segarkanDockDom();
      return;
    }

    if (e.target.matches('[data-px-impor-harapx]')) {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const p = deserialisasiHarapx(await f.text());
        await simpanProyek(p);
        daftarCache = await daftarProyek();
        resetStateProyek();
        proyekAktif = p;
        renderRoot();
        toast(`${tr('Proyek diimpor')}: ${p.nama}`);
      } catch {
        toast(tr('Berkas .harapx tidak valid'));
      }
      return;
    }
    if (e.target.matches('[data-px-pix-file]')) {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const rgba = gambarKeRgba(img);
        pixSumber = { ...rgba, nama: f.name || 'foto.png' };
        segarkanModalDom();
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast(tr('Gagal membaca foto')); };
      img.src = url;
      return;
    }
    if (e.target.id === 'px-pix-pal') { pixOpsi.palet = e.target.value; renderPratinjauPixelate(); return; }
    if (e.target.id === 'px-pix-dith') { pixOpsi.dither = e.target.value; renderPratinjauPixelate(); return; }

    if (e.target.matches('[data-px-tl-mode]')) {
      opsi.modePutar = e.target.value;
      return;
    }
    if (e.target.matches('[data-px-tl-spd]')) {
      opsi.kecepatanPutar = Number(e.target.value) || 1;
      return;
    }
    /* Fase 6: Change events Modal Teks, Remap, & Tween */
    if (e.target.id === 'px-txt-font') { stTeks.font = e.target.value; renderPratinjauTeks(); return; }
    if (e.target.id === 'px-txt-out') { stTeks.outline = !!e.target.checked; renderPratinjauTeks(); return; }
    if (e.target.id === 'px-txt-sh') { stTeks.bayangan = !!e.target.checked; renderPratinjauTeks(); return; }
    if (e.target.id === 'px-rm-dith' || e.target.id === 'px-rm-qdith') { stRemap.dither = !!e.target.checked; return; }
    /* Fase 7: Checkbox Modal Finishing */
    if (e.target.id === 'px-f7-lock') { stF7.kunciPalet = !!e.target.checked; renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-aa-sil') { stF7.aaJagaSiluet = !!e.target.checked; renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-gm-dither') { stF7.gradMapDither = !!e.target.checked; renderPratinjauF7(); return; }
    if (e.target.id === 'px-f7-vig-d') { stF7.vigDither = !!e.target.checked; return; }
    /* Fase 8: Change events Modal Game-Dev, Layer Adjustment, Grup & Optbar */
    if (e.target.id === 'px-f8-hue') { stF8.hueShift = !!e.target.checked; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-dither') { stF8.dither = !!e.target.checked; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-lock') { stF8.kunciPalet = !!e.target.checked; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-invy') { stF8.invertY = !!e.target.checked; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f8-tdith') { stF8.tileDither = !!e.target.checked; return; }
    if (e.target.id === 'px-f8-bgfr') { stF8.bgDeFringe = !!e.target.checked; renderPratinjauF8(); return; }
    if (e.target.id === 'px-f9-apng-sc') { stF9.apngSkala = Number(e.target.value) || 2; return; }
    if (e.target.id === 'px-f9-up-algo') { stF9.upscaleAlgo = e.target.value; return; }
    if (e.target.id === 'px-f9-kar') { stF9.karId = e.target.value; return; }
    if (e.target.id === 'px-f9-slot') { stF9.slotEkspresi = e.target.value; return; }
    if (e.target.id === 'px-f9-ksc') { stF9.karSkala = Number(e.target.value) || 8; return; }
    if (e.target.id === 'px-f11-cmode') { stF11.cycleMode = e.target.value; if (opsi.cycleAktif) mulaiCycleLive(); segarkanModalDom(); return; }
    if (e.target.id === 'px-f11-tl-spd') { stF11.tlSpeed = Number(e.target.value) || 2; return; }
    if (e.target.id === 'px-f11-tl-sc') { stF11.tlSkala = Number(e.target.value) || 2; return; }
    if (e.target.id === 'px-f13-isp-sc') { stF13.inspScale = Number(e.target.value) || 1; segarkanInspectorDom(); return; }
    if (e.target.id === 'px-f13-ref-file') {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        const url = String(rd.result || '');
        const img = new Image();
        img.onload = () => {
          refInspImg = img;
          stF13.refUrl = url;
          opsi.tampilInspector = true;
          segarkanInspectorDom();
          if (modalAktif === 'f13') segarkanModalDom();
          toast(tr('Gambar referensi dimuat ke Inspector'));
        };
        img.src = url;
      };
      rd.readAsDataURL(file);
      return;
    }
    if (e.target.matches('[data-px-f9-hb-jenis]') && proyekAktif) {
      normalisasiMetaProyek(proyekAktif);
      const i = Number(e.target.dataset.pxF9HbJenis);
      if (proyekAktif.hitboxes[i]) {
        proyekAktif.hitboxes[i].jenis = e.target.value;
        opsi.tampilPivotHitbox = true;
        kontrolKanvas?.segarkan();
        jadwalSimpan();
      }
      return;
    }
    if (e.target.matches('[data-px-ember-pola]')) { opsi.emberPola = e.target.value; return; }
    if (e.target.matches('[data-px-bentuk-jenis]')) { opsi.bentukJenis = e.target.value; return; }
    if (e.target.matches('[data-px-l-adj-jenis]') && proyekAktif) {
      const j = e.target.value;
      jalankanAksiStruktur(p => {
        const l = p.layer[p.layerAktif];
        if (!l || l.jenis !== 'adjust') return false;
        l.adjust = { jenis: j, nilai: j === 'hue' ? 30 : j === 'posterize' ? 4 : 0, gamma: 1.15 };
        return true;
      });
      return;
    }
    if (e.target.matches('[data-px-l-setgrp]') && proyekAktif) {
      const gid = e.target.value || null;
      jalankanAksiStruktur(p => {
        const l = p.layer[p.layerAktif];
        if (!l || l.jenis === 'group') return false;
        l.groupId = gid;
        return true;
      });
      return;
    }
    if (e.target.id === 'px-tw-ease') { stTween.easing = e.target.value; return; }
    if (e.target.id === 'px-tw-tr') { stTween.jejak = Number(e.target.value) || 0; return; }
    if (e.target.id === 'px-tw-tint') { stTween.pakaiWarnaJejak = !!e.target.checked; return; }
    if (e.target.matches('[data-px-dither-pola]')) {
      opsi.ditherPola = e.target.value;
      return;
    }
    if (e.target.matches('[data-px-ref-file]')) {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        refImgCache = img;
        opsi.refTampil = true;
        kontrolKanvas?.setGambarReferensi(img);
        const topBtn = root.querySelector('[data-px-modal="tampilan"]');
        if (topBtn) topBtn.classList.add('on');
        if (modalAktif === 'tampilan') segarkanModalDom();
        toast(tr('Gambar referensi dimuat'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast(tr('Gagal memuat gambar referensi')); };
      img.src = url;
      return;
    }
    if (e.target.matches('[data-px-l-blend]') && proyekAktif) {
      const blendBaru = e.target.value;
      jalankanAksiStruktur(p => {
        const l = p.layer[p.layerAktif];
        if (!l) return false;
        l.blend = blendBaru;
        return true;
      });
      return;
    }
    if (e.target.matches('[data-px-ganti-palet]') && proyekAktif) {
      proyekAktif.paletId = e.target.value;
      segarkanDockDom();
      jadwalSimpan();
      return;
    }
    if (e.target.matches('[data-px-impor-pal]') && proyekAktif) {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const daftar = uraiBerkasPalet(await f.text());
      if (!daftar.length) { toast(tr('Berkas palet tidak valid')); return; }
      proyekAktif.paletKustom = [...new Set([...proyekAktif.paletKustom, ...daftar])].slice(0, 64);
      segarkanDockDom();
      jadwalSimpan();
      toast(tr('{n} warna diimpor ke palet kustom', { n: daftar.length }));
    }
  });

  /* Pintasan keyboard standar Aseprite (Desktop — Fase 1 + Fase 2 + Fase 3 + Fase 4) */
  window.addEventListener('keydown', e => {
    const root = document.getElementById('px-root');
    if (!root || !document.body.contains(root)) return;
    if (modalAktif) {
      if (e.key === 'Escape') { e.preventDefault(); tutupModalAktif(); return; }
      if (modalAktif === 'f12' && stF12.tab === 'stage') {
        const kLow = e.key.toLowerCase();
        if (kLow === 'a' || e.key === 'ArrowLeft') { e.preventDefault(); stageInput.left = true; return; }
        if (kLow === 'd' || e.key === 'ArrowRight') { e.preventDefault(); stageInput.right = true; return; }
        if (kLow === 'w' || e.key === 'ArrowUp' || e.key === ' ') { e.preventDefault(); stageInput.jump = true; return; }
      }
      return;
    }
    if (!proyekAktif) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === ' ') { e.preventDefault(); kontrolKanvas?.setModifier({ space: true }); return; }
    if (e.key === 'Alt') { kontrolKanvas?.setModifier({ alt: true }); return; }
    if (e.key === 'Shift') { kontrolKanvas?.setModifier({ shift: true }); return; }

    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();

    if (mod && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) jalankanRedo();
      else jalankanUndo();
      return;
    }
    if (mod && k === 'y') {
      e.preventDefault();
      jalankanRedo();
      return;
    }
    if (mod && k === 'k') {
      e.preventDefault();
      modalAktif = modalAktif === 'cmd' ? '' : 'cmd';
      stF9.cmdQuery = '';
      if (modalAktif) segarkanModalDom();
      else tutupModalAktif();
      return;
    }
    /* Pintasan Fase 4: Alt+N (Frame baru), Alt+O (Onion Skin), Alt+P (Play/Pause) */
    if (e.altKey && !mod) {
      if (k === 'n') { e.preventDefault(); jalankanAksiStruktur(p => !!tambahFrame(p, { salin: false })); return; }
      if (k === 'o') { e.preventDefault(); opsi.onionAktif = !opsi.onionAktif; segarkanTimelineDom(); kontrolKanvas?.segarkan(); return; }
      if (k === 'p') {
        e.preventDefault();
        if (proyekAktif.frame.length > 1) {
          kontrolKanvas?.komitFloating({ pertahankanSeleksi: false });
          pemutar.toggle();
        }
        return;
      }
    }
    if (mod && k === 'a') { e.preventDefault(); kontrolKanvas?.pilihSemua(); return; }
    if (mod && k === 'd') { e.preventDefault(); kontrolKanvas?.batalSeleksi(); return; }
    if (mod && e.shiftKey && k === 'i') { e.preventDefault(); kontrolKanvas?.inversiSeleksi(); return; }
    if (mod && k === 'c') { e.preventDefault(); if (kontrolKanvas?.salinSeleksi()) toast(tr('Area seleksi disalin')); return; }
    if (mod && k === 'x') { e.preventDefault(); if (kontrolKanvas?.potongSeleksi()) toast(tr('Area seleksi dipotong')); return; }
    if (mod && k === 'v') { e.preventDefault(); if (kontrolKanvas?.tempelClipboard()) toast(tr('Ditempel — seret untuk atur posisi')); return; }
    if (mod || e.altKey) return;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const step = e.shiftKey ? 8 : 1;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
      const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      kontrolKanvas?.nudge(dx, dy);
      return;
    }

    if ((e.key === 'Delete' || e.key === 'Backspace') && kontrolKanvas?.adaSeleksi()) {
      e.preventDefault();
      kontrolKanvas.hapusSeleksi();
      return;
    }
    if (e.key === 'Enter') {
      if (kontrolKanvas?.adaFloating()) { kontrolKanvas.komitFloating({ pertahankanSeleksi: false }); return; }
      if (kontrolKanvas?.adaPoligonAktif()) { kontrolKanvas.terapkanPoligon(); return; }
    }
    if (e.key === 'Escape') {
      if (modalAktif) { tutupModalAktif(); return; }
      if (kontrolKanvas?.adaPoligonAktif()) { kontrolKanvas.batalPoligon(); return; }
      if (kontrolKanvas?.adaBezierAktif?.()) { kontrolKanvas.batalBezier(); return; }
      if (kontrolKanvas?.adaSeleksi()) { kontrolKanvas.batalSeleksi(); return; }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      thumbMenuBuka = !thumbMenuBuka;
      segarkanMenuJempolDom();
      return;
    }
    const mapAlat = {
      b: 'pensil', e: 'hapus', l: 'garis', u: 'persegi', o: 'elips', p: 'poligon',
      g: 'ember', i: 'pipet', r: 'ganti-warna', h: 'tangan',
      m: 'sel-kotak', c: 'sel-elips', q: 'sel-lasso', w: 'sel-wand',
      d: 'dither', j: 'grad-dither', s: 'shading', k: 'stamp',
      t: 'teks', v: 'tilemap',
      y: 'bezier', a: 'spray', n: 'smudge', z: 'bentuk-iso', f: 'normal-kuas',
    };
    if (mapAlat[k] && !(mod && k === 'z')) {
      if (opsi.alat === 'bezier' && mapAlat[k] !== 'bezier') kontrolKanvas?.batalBezier?.();
      opsi.alat = mapAlat[k];
      root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === opsi.alat));
      segarkanOptBar();
      kontrolKanvas?.segarkan();
      if (opsi.alat === 'teks' && !kontrolKanvas?.adaFloating?.()) { modalAktif = 'teks'; segarkanModalDom(); }
      return;
    }
    if (k === 'x') {
      const tmp = opsi.warnaPrimer;
      opsi.warnaPrimer = opsi.warnaSekunder;
      opsi.warnaSekunder = tmp;
      segarkanDockDom();
    } else if (k === '[') {
      opsi.ukuranKuas = Math.max(1, opsi.ukuranKuas - 1);
      segarkanOptBar();
      kontrolKanvas?.segarkan();
    } else if (k === ']') {
      opsi.ukuranKuas = Math.min(16, opsi.ukuranKuas + 1);
      segarkanOptBar();
      kontrolKanvas?.segarkan();
    } else if (k === ',') {
      if (proyekAktif.frame.length > 1) pindahFrameKe((proyekAktif.frameAktif || 0) - 1);
    } else if (k === '.') {
      if (proyekAktif.frame.length > 1) pindahFrameKe((proyekAktif.frameAktif || 0) + 1);
    } else if (k === '0') { kontrolKanvas?.fitLayar(); }
    else if (k === '=' || k === '+') { kontrolKanvas?.zoomIn(); }
    else if (k === '-') { kontrolKanvas?.zoomOut(); }
  });

  window.addEventListener('keyup', e => {
    if (e.key === ' ') kontrolKanvas?.setModifier({ space: false });
    if (e.key === 'Alt') kontrolKanvas?.setModifier({ alt: false });
    if (e.key === 'Shift') kontrolKanvas?.setModifier({ shift: false });
    const kLow = e.key.toLowerCase();
    if (kLow === 'a' || e.key === 'ArrowLeft') stageInput.left = false;
    if (kLow === 'd' || e.key === 'ArrowRight') stageInput.right = false;
    if (kLow === 'w' || e.key === 'ArrowUp' || e.key === ' ') stageInput.jump = false;
  });

  const activeStagePointers = new Map();
  document.addEventListener('pointerdown', e => {
    const dragH = e.target.closest?.('[data-px-insp-drag]');
    if (dragH && !e.target.closest?.('button')) {
      const panel = document.getElementById('px-insp');
      if (panel) {
        dragInsp = { ox: e.clientX - stF13.inspX, oy: e.clientY - stF13.inspY };
        e.preventDefault();
        return;
      }
    }
    const kb = e.target.closest?.('[data-px-f12-key]');
    if (!kb || modalAktif !== 'f12' || stF12.tab !== 'stage') return;
    e.preventDefault();
    const key = kb.dataset.pxF12Key;
    if (key in stageInput) {
      activeStagePointers.set(e.pointerId, key);
      stageInput[key] = true;
    }
  });
  document.addEventListener('pointermove', e => {
    if (!dragInsp) return;
    const stage = document.getElementById('px-stage');
    const panel = document.getElementById('px-insp');
    if (!stage || !panel) return;
    const maxX = Math.max(8, stage.clientWidth - panel.offsetWidth - 8);
    const maxY = Math.max(8, stage.clientHeight - panel.offsetHeight - 8);
    stF13.inspX = Math.max(8, Math.min(maxX, Math.round(e.clientX - dragInsp.ox)));
    stF13.inspY = Math.max(8, Math.min(maxY, Math.round(e.clientY - dragInsp.oy)));
    panel.style.left = `${stF13.inspX}px`;
    panel.style.top = `${stF13.inspY}px`;
  });
  const lepasStagePointer = e => {
    dragInsp = null;
    if (e && activeStagePointers.has(e.pointerId)) {
      const key = activeStagePointers.get(e.pointerId);
      activeStagePointers.delete(e.pointerId);
      if (![...activeStagePointers.values()].includes(key)) stageInput[key] = false;
      return;
    }
    activeStagePointers.clear();
    stageInput.left = false; stageInput.right = false; stageInput.jump = false;
  };
  document.addEventListener('pointerup', lepasStagePointer);
  document.addEventListener('pointercancel', lepasStagePointer);

  window.addEventListener('blur', () => {
    kontrolKanvas?.setModifier({ space: false, alt: false, shift: false });
    lepasStagePointer(null);
  });
}

export function ambilKonteksPiksel() {
  const p = proyekAktif;
  if (!p) {
    return {
      modul: 'pixel',
      namaModul: 'Studio Piksel',
      tab: 'galeri',
      chips: [
        { id: 'px-pal', label: 'Buat palet warna', prompt: 'Buatkan palet warna pixel art 6 warna tema senja retro' },
      ],
    };
  }
  return {
    modul: 'pixel',
    namaModul: 'Studio Piksel',
    tab: tabDockAktif || 'palet',
    modal: modalAktif || '',
    state: {
      nama: p.nama || '',
      ukuran: `${p.lebar}×${p.tinggi}`,
      layer: (p.layers || []).length,
      frame: (p.frames || []).length,
    },
    selection: {
      jenis: 'sprite',
      id: String(p.id || ''),
      judul: p.nama || 'Kanvas Piksel',
      ekstra: { ukuran: `${p.lebar}×${p.tinggi}`, tab: tabDockAktif || 'palet' },
    },
    chips: [
      { id: 'px-palet', label: 'Buat palet serasi', prompt: 'Sarankan palet warna 8-warna untuk proyek pixel art ini' },
      { id: 'px-sprite', label: 'Ide sprite cepat', prompt: 'Buatkan inspirasi sprite sederhana sesuai ukuran kanvas ini' },
    ],
  };
}
