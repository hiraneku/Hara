import { pantauProses } from '../core/proses.js?v=20261216024527';
/**
 * Modul Bulk Renamer — Hara
 *
 * Mengikuti kontrak modul Hara:
 * - registerViews ke router
 * - state management independen
 * - integrasi UI, preset, file picker, auto ZIP extractor, audio ID3 metadata parser, EXIF parser, manual reordering, dan ekspor catatan Hara
 */

import { registerViews, onAfterRender, cur, go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { openPop, closeAll } from '../notes/menus/pop.js?v=20261216024527';
import { unduh, namaBerkasAman } from '../notes/berkas-unduh.js?v=20261216024527';
import { muatDataIo, muatRenamerAlat } from '../notes/lazy-loader.js?v=20261216024527';
import { terlihat } from '../notes/kunci.js?v=20261216024527';
import { state as haraStoreState } from '../core/store.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import {
  createRenamerItem,
  createRule,
  cloneRule,
  parseFileName,
  RULE_TYPES,
  RULE_METADATA,
  DEFAULT_PRESETS,
  FILE_STATUS,
  formatFileSize,
  sanitizeFileName,
} from './model.js?v=20261216024527';
import { runPipeline, sortFiles } from './engine.js?v=20261216024527';
import {
  renamerView,
  filterAndSearchItems,
  renderFilterTabsContent,
  renderTableContainerContent,
  renderFooterBar,
  renderLiveSampleBanner,
  renderExtChips,
  renderConflictPanel,
  renderSmartSuggestionsBar,
  renderFlashFillBanner,
  renderDuplicateBanner,
} from './view.js?v=20261216024527';
import {
  deteksiFlashFillInline,
  analisisDuplikatAntrean,
  terapkanAksiDuplikat,
  sarankanResepOtomatis,
} from './asisten.js?v=20261216024527';
import {
  kategoriBerkas,
  ringkasAturan,
  hitungDampakAturan,
} from './diff-nama.js?v=20261216024527';
import { buatSkripRename } from './organisasi.js?v=20261216024527';
import { createZipBlob } from './zip.js?v=20261216024527';
import { extractZip, CATEGORY_LABELS } from './unzip.js?v=20261216024527';
import { parseExif } from './exif.js?v=20261216024527';
import { parseId3 } from './id3.js?v=20261216024527';
import { simpanKvSoon, muatKv } from '../core/riwayat-sesi.js?v=20261216024527';
import { buatCsvLog, MAKS_LOG } from './log.js?v=20261216024527';

/* ── K26 · log ganti nama lintas sesi (IndexedDB) ──
   Riwayat UNDO renamer tetap di memori: undo memulihkan objek berkas yang
   hanya hidup selama sesi (ID berkas dibuat ulang saat dijatuhkan), jadi
   tidak bermakna setelah reload. Log, yang hanya teks, boleh disimpan. */
const KUNCI_LOG = 'log:renamer';
function simpanLogSoon() {
  simpanKvSoon(KUNCI_LOG, () => renamerState.log.slice(-MAKS_LOG));
}

/** Konteks untuk dialog alat lanjutan (alat.js). */
export const renamerAlatCtx = () => ({ state: renamerState, render: renderRenamerScreen });

/** Unduh log ganti nama sebagai CSV (dipanggil dari palette). */
export function unduhLogRenamerCsv() {
  if (renamerState.log.length === 0) {
    toast(tr('Belum ada log ganti nama'));
    return;
  }
  const blob = new Blob([buatCsvLog(renamerState.log)], { type: 'text/csv;charset=utf-8' });
  unduh('log-ganti-nama.csv', blob, 'text/csv;charset=utf-8');
}

const CUSTOM_PRESETS_KEY = 'hara.renamer.custom_presets';

function muatCustomPresets() {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function simpanCustomPresets(list) {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(list));
  } catch (e) {}
}

// State internal modul renamer
export const renamerState = {
  files: [],
  rules: [
    createRule(RULE_TYPES.CLEAN, { removeWebSpam: true, collapseSpaces: true, sanitizeOS: true }),
    createRule(RULE_TYPES.CASE, { target: 'base', format: 'kebab' }),
    createRule(RULE_TYPES.EXTENSION, { mode: 'lower' }),
  ],
  filter: 'all',
  extFilter: 'all',
  searchQuery: '',
  sortBy: 'name-asc',
  collisionStrategy: 'warn',
  folderPattern: '',
  previewMode: 'list',
  visibleLimit: 120,
  scriptFormat: 'sh',
  exportZipName: 'Arsip_Terganti_Nama.zip',
  undoStack: [],
  log: [],
  directoryHandle: null,
  mobileTab: 'rules',
  collapsedRules: {},
  editingFileId: null,
  dismissedSuggestions: false,
  dismissedFlashFillKey: '',
  dupHashes: new Map(),
  isScanningDup: false,
  ecosystemSource: null,
};

function presetPintasan() {
  const list = muatCustomPresets();
  const pribadi = Array.isArray(list) ? list.filter(p => typeof p?.id === 'string' && p.id.startsWith('custom-') &&
    typeof p.name === 'string' && p.name.trim() && Array.isArray(p.rules) && p.rules.length &&
    p.rules.every(r => r && Object.hasOwn(RULE_METADATA, r.type))) : [];
  return [...DEFAULT_PRESETS, ...pribadi];
}

export function daftarPresetPintasan() {
  return presetPintasan().map(p => ({id:p.id, nama:p.id.startsWith('custom-') ? p.name : tr(p.name)}));
}

const tandaAturan = rules => JSON.stringify(rules.map(({type,enabled,params}) => [type,enabled,params]));
const aturanAwal = tandaAturan(renamerState.rules);
export function siapkanPintasan(id) {
  const p = presetPintasan().find(x => x.id === id);
  if (!p) return false;
  const rules = p.rules.map(r => createRule(r.type, r.params));
  const aktif = tandaAturan(renamerState.rules);
  if (aktif !== tandaAturan(rules)) {
    if ((aktif !== aturanAwal || renamerState.files.length) &&
        !window.confirm(tr('Ganti aturan saat ini dengan preset pintasan?'))) return true;
    renamerState.rules = rules;
    renamerState.collapsedRules = {};
  }
  renamerState.mobileTab = 'rules';
  return true;
}

function jalankanPipeline(files = renamerState.files) {
  return runPipeline(files, renamerState.rules, {
    collisionStrategy: renamerState.collisionStrategy,
    groups: renamerState.groups || {},
    folderPattern: renamerState.folderPattern || '',
  });
}

let _liveTimer = null;
function jadwalkanUpdateLive() {
  if (renamerState.files.length <= 80) {
    updateLivePreviewOnly();
    return;
  }
  clearTimeout(_liveTimer);
  _liveTimer = setTimeout(() => {
    _liveTimer = null;
    updateLivePreviewOnly();
  }, 45);
  _liveTimer?.unref?.();
}

// Cache objectURL thumbnail foto (dikelola aman dengan revoke agar 0 memory leak)
const _thumbMap = new Map();
function siapkanThumbnail(files = []) {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return _thumbMap;
  const activeIds = new Set(files.map(f => f.id));
  for (const [id, url] of _thumbMap.entries()) {
    if (!activeIds.has(id)) {
      try { URL.revokeObjectURL(url); } catch {}
      _thumbMap.delete(id);
    }
  }
  for (const f of files) {
    if (_thumbMap.has(f.id)) continue;
    const info = kategoriBerkas(f.originalName);
    if (info.isFoto && f.file && typeof Blob !== 'undefined' && f.file instanceof Blob && /^image\//i.test(f.file.type || '')) {
      try { _thumbMap.set(f.id, URL.createObjectURL(f.file)); } catch {}
    }
  }
  return _thumbMap;
}
function bersihkanSemuaThumbnail() {
  if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    for (const url of _thumbMap.values()) {
      try { URL.revokeObjectURL(url); } catch {}
    }
  }
  _thumbMap.clear();
}

function hitungSmartAssistState() {
  const files = renamerState.files || [];
  const smartSuggestions = (!renamerState.dismissedSuggestions && files.length > 0)
    ? sarankanResepOtomatis(files)
    : [];

  const ffRaw = deteksiFlashFillInline(files);
  const ffKey = files
    .filter(f => f && f.manualName && f.manualName !== f.originalName)
    .map(f => `${f.id}:${f.manualName}`)
    .join('|');
  const flashFill = (ffRaw.kandidat.length > 0 && ffKey && ffKey !== renamerState.dismissedFlashFillKey)
    ? { ...ffRaw, key: ffKey }
    : null;

  const dupInfo = files.length >= 2
    ? analisisDuplikatAntrean(files, renamerState.dupHashes)
    : { groups: [], byFileId: {}, duplicateExtraCount: 0 };

  return { smartSuggestions, flashFill, dupInfo };
}

function bangunViewState(pipelineRes) {
  siapkanThumbnail(renamerState.files);
  const ruleImpacts = hitungDampakAturan(renamerState.files, renamerState.rules, {
    groups: renamerState.groups || {},
  });
  const { smartSuggestions, flashFill, dupInfo } = hitungSmartAssistState();
  return {
    files: renamerState.files,
    rules: renamerState.rules,
    filter: renamerState.filter,
    extFilter: renamerState.extFilter,
    searchQuery: renamerState.searchQuery,
    sortBy: renamerState.sortBy,
    collisionStrategy: renamerState.collisionStrategy,
    folderPattern: renamerState.folderPattern || '',
    previewMode: renamerState.previewMode || 'list',
    visibleLimit: renamerState.visibleLimit || 120,
    exportZipName: renamerState.exportZipName,
    hasUndo: renamerState.undoStack.length > 0,
    undoCount: renamerState.undoStack.length,
    mobileTab: renamerState.mobileTab,
    collapsedRules: renamerState.collapsedRules,
    editingFileId: renamerState.editingFileId,
    ruleImpacts,
    thumbMap: _thumbMap,
    smartSuggestions,
    flashFill,
    dupInfo,
    isScanningDup: renamerState.isScanningDup,
    pipelineRes,
  };
}

// State sementara dialog ekstraksi ZIP
let _pendingZipExtract = null;

// Data contoh untuk demo instan (termasuk simulasi EXIF kamera & Audio ID3)
const SAMPLE_DEMO_FILES = [
  { name: 'IMG_2026_09_29%20(1).JPG', camera: 'Sony A7IV', date: new Date('2026-09-29T10:15:00'), id3: null },
  { name: 'IMG_2026_09_29%20(2).JPG', camera: 'Sony A7IV', date: new Date('2026-09-29T10:16:30'), id3: null },
  { name: 'Track_01_Audio.mp3', camera: null, date: null, id3: { artist: 'NIKI', title: 'High School in Jakarta', track: '01', album: 'Nicole' } },
  { name: 'Track_02_Audio.mp3', camera: null, date: null, id3: { artist: 'NIKI', title: 'Backburner', track: '02', album: 'Nicole' } },
  { name: 'Draft%20Laporan%20Keuangan%20[FINAL].docx', camera: null, date: null, id3: null },
  { name: 'Manga_Ch01_Page (1).PNG', camera: null, date: null, id3: null },
];

export function muatBerkasDemo() {
  renamerState.files = SAMPLE_DEMO_FILES.map((item, idx) =>
    createRenamerItem({
      originalName: item.name,
      size: (idx + 1) * 1024 * 350,
      path: 'Contoh_Demo',
      lastModified: item.date ? item.date.getTime() : Date.now() - idx * 86400000,
      file: new Blob([`Contoh isi dummy berkas ${item.name}`], { type: 'text/plain' }),
      meta: {
        exif: item.camera ? { model: item.camera, date: item.date } : null,
        id3: item.id3 || null,
      },
    })
  );
  renamerState.files = sortFiles(renamerState.files, renamerState.sortBy);
  renamerState.dismissedSuggestions = false;
  renamerState.dismissedFlashFillKey = '';
  renamerState.dupHashes.clear();
  renamerState.ecosystemSource = null;
  toast(tr('6 berkas contoh demo berhasil dimuat'));
  renderRenamerScreen();
}

/**
 * Memuat seluruh catatan dari Hara ke antrean Renamer
 */
export async function imporCatatanHara() {
  const activeNotes = (haraStoreState.notes || []).filter(n => !n.deletedAt && terlihat(n));
  if (activeNotes.length === 0) {
    toast(tr('Belum ada catatan di Hara untuk dimuat'));
    return;
  }
  const { markdownDariCatatan } = await muatDataIo();

  const loaded = activeNotes.map(n => {
    const rawTitle = (n.title || '').trim() || 'Tanpa Judul';
    const safeName = `${namaBerkasAman(rawTitle)}.md`;
    const mdContent = markdownDariCatatan(n);
    const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });

    return createRenamerItem({
      originalName: safeName,
      size: blob.size,
      lastModified: n.updatedAt || Date.now(),
      path: 'Catatan_Hara',
      file: blob,
      meta: {
        noteId: n.id,
        tags: n.tags || [],
      },
    });
  });

  renamerState.files = sortFiles(loaded, renamerState.sortBy);
  renamerState.dismissedSuggestions = false;
  renamerState.ecosystemSource = null;
  renamerState.exportZipName = `Ekspor_Catatan_Hara_${new Date().toISOString().slice(0, 10)}.zip`;

  // Pasang preset penamaan rapi untuk catatan
  renamerState.rules = [
    createRule(RULE_TYPES.CLEAN, { removeWebSpam: true, collapseSpaces: true, sanitizeOS: true }),
    createRule(RULE_TYPES.TOKEN, { pattern: '{date}_{name}', digits: 2 }),
    createRule(RULE_TYPES.EXTENSION, { mode: 'lower' }),
  ];

  toast(tr('Berhasil memuat {n} catatan Hara!', { n: loaded.length }));
  renderRenamerScreen();
}

/**
 * Fase 4 (R4.3): Impor daftar lagu dari Pustaka Musik Hara.
 */
export async function imporMusikHara() {
  const musikSimpan = await import('../musik/simpan.js?v=20261216024527');
  const laguList = musikSimpan.daftarLagu({ termasukTersaring: true }) || [];
  if (laguList.length === 0) {
    toast(tr('Belum ada lagu di Pustaka Musik Hara'));
    return;
  }

  const loaded = laguList.map((lg, idx) => {
    const namaAsal = (lg.nama || lg.namaBerkas || `Lagu_${idx + 1}`).trim();
    const punyaExt = /\.[a-z0-9]{2,5}$/i.test(namaAsal);
    const fullName = punyaExt ? namaAsal : `${namaAsal}.mp3`;
    return createRenamerItem({
      originalName: fullName,
      size: lg.ukuran || 0,
      lastModified: lg.ditambahkan || Date.now(),
      path: lg.lokasi || 'Musik_Hara',
      meta: {
        ecosystem: 'musik',
        ecoId: lg.id,
        id3: {
          title: lg.nama || '',
          artist: lg.artis || '',
          album: lg.album || '',
          duration: lg.durasi || 0,
          track: String(idx + 1).padStart(2, '0'),
        },
      },
    });
  });

  renamerState.files = sortFiles(loaded, renamerState.sortBy);
  renamerState.ecosystemSource = 'musik';
  renamerState.dismissedSuggestions = false;
  toast(tr('Berhasil memuat {n} lagu dari Musik Hara!', { n: loaded.length }));
  renderRenamerScreen();
}

/**
 * Fase 4 (R4.3): Impor daftar proyek dari Studio Foto Hara.
 */
export async function imporStudioFotoHara() {
  const fotoSimpan = await import('../foto/simpan.js?v=20261216024527');
  const proyekList = fotoSimpan.daftarProyek() || [];
  if (proyekList.length === 0) {
    toast(tr('Belum ada proyek di Studio Foto Hara'));
    return;
  }

  const loaded = proyekList.map((pr, idx) => {
    const nama = (pr.nama || `Foto_${idx + 1}`).trim();
    const fullName = /\.[a-z0-9]{2,5}$/i.test(nama) ? nama : `${nama}.jpg`;
    const item = createRenamerItem({
      originalName: fullName,
      size: 0,
      lastModified: pr.diubah || pr.dibuat || Date.now(),
      path: 'Studio_Foto',
      meta: {
        ecosystem: 'foto',
        ecoId: pr.id,
        exif: {
          width: pr.lebar || 0,
          height: pr.tinggi || 0,
          dateTaken: pr.dibuat || Date.now(),
        },
      },
    });
    if (pr.thumb) _thumbMap.set(item.id, pr.thumb);
    return item;
  });

  renamerState.files = sortFiles(loaded, renamerState.sortBy);
  renamerState.ecosystemSource = 'foto';
  renamerState.dismissedSuggestions = false;
  toast(tr('Berhasil memuat {n} proyek Studio Foto!', { n: loaded.length }));
  renderRenamerScreen();
}

/**
 * Fase 4 (R4.3): Impor daftar karya dari Studio Piksel Hara.
 */
export async function imporStudioPikselHara() {
  const pxSimpan = await import('../pixel/simpan.js?v=20261216024527');
  const proyekList = (await pxSimpan.daftarProyek()) || [];
  if (proyekList.length === 0) {
    toast(tr('Belum ada karya di Studio Piksel Hara'));
    return;
  }

  const loaded = proyekList.map((pr, idx) => {
    const nama = (pr.nama || `Sprite_${idx + 1}`).trim();
    const fullName = /\.[a-z0-9]{2,5}$/i.test(nama) ? nama : `${nama}.png`;
    const item = createRenamerItem({
      originalName: fullName,
      size: 0,
      lastModified: pr.diubah || pr.dibuat || Date.now(),
      path: 'Studio_Piksel',
      meta: {
        ecosystem: 'pixel',
        ecoId: pr.id,
        exif: {
          width: pr.lebar || 32,
          height: pr.tinggi || 32,
        },
      },
    });
    if (pr.thumb) _thumbMap.set(item.id, pr.thumb);
    return item;
  });

  renamerState.files = sortFiles(loaded, renamerState.sortBy);
  renamerState.ecosystemSource = 'pixel';
  renamerState.dismissedSuggestions = false;
  toast(tr('Berhasil memuat {n} karya Studio Piksel!', { n: loaded.length }));
  renderRenamerScreen();
}

/**
 * Fase 4 (R4.3): Dialog pilih sumber Ekosistem Hara.
 */
export function bukaDialogEkosistemHara() {
  openPop(`
    <div class="rn-modal-box">
      <div class="rn-modal-header">
        <div class="rn-modal-title">${tr('Impor dari Ekosistem Hara')}</div>
        <button type="button" class="rn-btn-micro" data-rn-close-modal="1">✕</button>
      </div>
      <div class="rn-modal-desc">${tr('Muat & rapikan nama koleksi Anda langsung dari modul Hara lainnya (100% offline).')}</div>
      <div class="rn-eco-grid">
        <button type="button" class="rn-eco-card" data-rn-eco="notes">
          <b>${tr('Catatan Hara')}</b>
          <span>${tr('Ekspor & beri nama ulang semua catatan Markdown')}</span>
        </button>
        <button type="button" class="rn-eco-card" data-rn-eco="musik">
          <b>${tr('Pustaka Musik Hara')}</b>
          <span>${tr('Rapikan judul lagu dengan token ID3 & ubah langsung')}</span>
        </button>
        <button type="button" class="rn-eco-card" data-rn-eco="foto">
          <b>${tr('Studio Foto Hara')}</b>
          <span>${tr('Rapikan nama proyek foto & simpan langsung ke galeri')}</span>
        </button>
        <button type="button" class="rn-eco-card" data-rn-eco="pixel">
          <b>${tr('Studio Piksel Hara')}</b>
          <span>${tr('Beri nomor seri sprite & karya pixel art Anda')}</span>
        </button>
      </div>
    </div>
  `);
}

/**
 * Fase 4 (R4.2): Pemindaian mendalam SHA-256 & dHash visual langsung di antrean.
 */
export async function pindaiDuplikatMendalam() {
  if (renamerState.files.length < 2) {
    toast(tr('Muat minimal 2 berkas untuk memindai duplikat'));
    return;
  }
  renamerState.isScanningDup = true;
  updateLivePreviewOnly();
  try {
    const { hitungSha256, dHashDariBlob } = await import('./lanjutan.js?v=20261216024527');
    for (const f of renamerState.files) {
      if (!f || !f.file || typeof f.file.arrayBuffer !== 'function') continue;
      const prev = renamerState.dupHashes.get(f.id) || {};
      let sha = prev.sha || '';
      let dhash = prev.dhash || '';
      if (!sha && typeof globalThis.crypto?.subtle?.digest === 'function') {
        try {
          sha = await hitungSha256(await f.file.arrayBuffer());
        } catch {}
      }
      if (!dhash && /^image\//i.test(f.file.type || '') && typeof dHashDariBlob === 'function') {
        try {
          dhash = await dHashDariBlob(f.file);
        } catch {}
      }
      if (sha || dhash) renamerState.dupHashes.set(f.id, { sha, dhash });
    }
    const info = analisisDuplikatAntrean(renamerState.files, renamerState.dupHashes);
    if (info.groups.length === 0) {
      toast(tr('Tidak ditemukan berkas duplikat atau foto mirip'));
    } else {
      toast(tr('Ditemukan {n} grup duplikat ({m} berkas ekstra)', { n: info.groups.length, m: info.duplicateExtraCount }));
    }
  } finally {
    renamerState.isScanningDup = false;
    updateLivePreviewOnly();
  }
}

/**
 * Render ulang layar renamer jika sedang aktif.
 */
export function renderRenamerScreen() {
  if (cur !== 'renamer') return;
  const wrap = document.getElementById('wrap');
  if (!wrap) return;

  const pipelineRes = jalankanPipeline();
  const scrollY = wrap.scrollTop;
  wrap.innerHTML = renamerView(bangunViewState(pipelineRes), pipelineRes);
  wrap.scrollTop = scrollY;
}

/**
 * Perbarui pratinjau live secara presisi & langsung tanpa menghancurkan
 * elemen input yang sedang diketik pengguna (mencegah keyboard tertutup di HP / kehilangan fokus).
 */
export function updateLivePreviewOnly() {
  if (cur !== 'renamer') return;
  const tableContainer = document.querySelector('.rn-table-container');
  if (!tableContainer) {
    return renderRenamerScreen();
  }

  siapkanThumbnail(renamerState.files);
  const pipelineRes = jalankanPipeline();
  const { smartSuggestions, flashFill, dupInfo } = hitungSmartAssistState();

  const displayItems = filterAndSearchItems(
    pipelineRes.items,
    renamerState.filter,
    renamerState.searchQuery,
    renamerState.extFilter
  );

  // 1. Update daftar kartu berkas diff atau pohon folder
  tableContainer.innerHTML = renderTableContainerContent(displayItems, renamerState.files.length, {
    editingId: renamerState.editingFileId,
    thumbMap: _thumbMap,
    previewMode: renamerState.previewMode || 'list',
    visibleLimit: renamerState.visibleLimit || 120,
    dupByFileId: dupInfo ? dupInfo.byFileId : null,
  });

  // 2. Update Sticky Live Sample Banner, Smart Assist & Panel Inspeksi Konflik
  const sampleEl = document.getElementById('rn-sample-bar');
  const newSampleHtml = renderLiveSampleBanner(pipelineRes);
  if (sampleEl && newSampleHtml) sampleEl.outerHTML = newSampleHtml;

  const sugHost = document.querySelector('.rn-suggest-host');
  if (sugHost) sugHost.innerHTML = renderSmartSuggestionsBar(smartSuggestions);

  const ffHost = document.querySelector('.rn-ff-host');
  if (ffHost) ffHost.innerHTML = renderFlashFillBanner(flashFill);

  const dupHost = document.querySelector('.rn-dup-host');
  if (dupHost) dupHost.innerHTML = renderDuplicateBanner(dupInfo, renamerState.isScanningDup);

  const conflictHost = document.querySelector('.rn-conflict-host');
  if (conflictHost) conflictHost.innerHTML = renderConflictPanel(pipelineRes);

  // 3. Update tab filter & chip ekstensi
  const filterTabs = document.querySelector('.rn-filter-tabs');
  if (filterTabs) {
    filterTabs.innerHTML = renderFilterTabsContent(renamerState, pipelineRes);
  }
  const extHost = document.querySelector('.rn-ext-host');
  if (extHost) {
    extHost.innerHTML = renderExtChips(renamerState.files, renamerState.extFilter);
  }

  // 4. Update tab mobile badges
  const mTabRules = document.querySelector('[data-rn-mtab="rules"] span');
  const activeCount = renamerState.rules.filter(r => r.enabled).length;
  if (mTabRules) mTabRules.textContent = `${activeCount}/${renamerState.rules.length}`;
  const mTabPrev = document.querySelector('[data-rn-mtab="preview"] span');
  if (mTabPrev) {
    const err = pipelineRes.conflictCount + pipelineRes.invalidCount;
    mTabPrev.textContent = `${pipelineRes.changedCount}${err ? ` · !${err}` : ''}`;
  }

  // 5. Update footer bar
  const footerBar = document.querySelector('.rn-footer-bar');
  const newFooterHtml = renderFooterBar(renamerState, pipelineRes);
  if (footerBar) {
    if (newFooterHtml) {
      footerBar.outerHTML = newFooterHtml;
    } else {
      footerBar.remove();
    }
  } else if (newFooterHtml) {
    const container = document.querySelector('.rn-container');
    if (container) {
      container.insertAdjacentHTML('beforeend', newFooterHtml);
    }
  }

  // 6. Update badge jumlah aturan aktif, ringkasan aturan, & lencana dampak per aturan
  const chipRules = document.getElementById('rn-rules-count');
  if (chipRules) chipRules.textContent = `${activeCount}/${renamerState.rules.length}`;

  const dampak = hitungDampakAturan(renamerState.files, renamerState.rules, {
    groups: renamerState.groups || {},
  });
  for (const r of renamerState.rules) {
    const sumEl = document.querySelector(`[data-rn-rsummary="${r.id}"]`);
    if (sumEl) sumEl.textContent = ringkasAturan(r);
    const impEl = document.querySelector(`[data-rn-impact="${r.id}"]`);
    if (impEl) {
      const n = dampak[r.id] || 0;
      impEl.textContent = String(n);
      impEl.classList.toggle('on', n > 0);
    }
  }
}

/**
 * Membaca EXIF dari berkas gambar JPEG
 */
async function ekstrakExifItem(file) {
  if (!file || !(file instanceof Blob)) return null;
  const name = file.name || '';
  if (!/\.(jpe?g)$/i.test(name)) return null;

  try {
    const slice = file.slice(0, 65536);
    const buf = await slice.arrayBuffer();
    return parseExif(buf);
  } catch (e) {
    return null;
  }
}

/**
 * Membaca ID3 dari berkas audio
 */
async function ekstrakId3Item(file) {
  if (!file || !(file instanceof Blob)) return null;
  const name = file.name || '';
  if (!/\.(mp3|m4a|flac|wav|ogg)$/i.test(name)) return null;

  try {
    const size = file.size;
    // Baca 16KB awal (ID3v2) dan 128 byte akhir (ID3v1)
    const sliceStart = await file.slice(0, 16384).arrayBuffer();
    let id3Data = parseId3(sliceStart);

    if (!id3Data.title && size > 128) {
      const sliceEnd = await file.slice(size - 128, size).arrayBuffer();
      id3Data = parseId3(sliceEnd);
    }
    return id3Data;
  } catch (e) {
    return null;
  }
}

/**
 * Membuka Modal Pemilihan Berkas dari dalam ZIP
 */
function bukaModalSeleksiZip(zipFileName, rawExtractedFiles) {
  const categories = new Set();
  const fileItems = rawExtractedFiles.map((f, idx) => {
    categories.add(f.category);
    return {
      ...f,
      id: `zip-f-${idx}`,
      selected: true,
    };
  });

  _pendingZipExtract = {
    zipName: zipFileName,
    files: fileItems,
    selectedCategory: 'all',
  };

  renderModalSeleksiZipContent();
}

function renderModalSeleksiZipContent() {
  if (!_pendingZipExtract) return;
  const { zipName, files, selectedCategory } = _pendingZipExtract;

  const counts = { all: files.length };
  files.forEach(f => {
    counts[f.category] = (counts[f.category] || 0) + 1;
  });

  const displayFiles = selectedCategory === 'all'
    ? files
    : files.filter(f => f.category === selectedCategory);

  const selectedCount = files.filter(f => f.selected).length;

  const html = `
    <div class="rn-modal-box" style="max-width: 600px">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">
        <div>
          <h3 class="rn-modal-title">${tr('Pilih Berkas dari ZIP')}</h3>
          <p style="font-size:12.5px;color:var(--muted);margin:3px 0 0">
            ${esc(zipName)} · ${tr('{n} berkas ditemukan', { n: files.length })}
          </p>
        </div>
        <button class="btn btn-sec" data-pop-close style="height:28px;padding:0 8px;font-size:11px">✕</button>
      </div>

      <!-- Kategori Filter -->
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <button class="rn-token-chip ${selectedCategory === 'all' ? 'on' : ''}" data-rn-zip-cat="all" style="${selectedCategory === 'all' ? 'background:var(--accent);color:#fff;font-weight:600' : ''}">
          Semua (${counts.all})
        </button>
        ${Object.entries(CATEGORY_LABELS).filter(([k]) => k !== 'all' && counts[k]).map(([k, label]) => `
          <button class="rn-token-chip ${selectedCategory === k ? 'on' : ''}" data-rn-zip-cat="${k}" style="${selectedCategory === k ? 'background:var(--accent);color:#fff;font-weight:600' : ''}">
            ${label} (${counts[k]})
          </button>
        `).join('')}
      </div>

      <!-- Tombol Aksi Seleksi Cepat -->
      <div style="display:flex;align-items:center;justify-content:space-between;padding:4px 2px;font-size:12px;color:var(--muted)">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="checkbox" id="rn-zip-select-all" ${selectedCount === files.length ? 'checked' : ''}>
          <span>${tr('Pilih Semua')} (${selectedCount}/${files.length})</span>
        </label>
        <span style="font-size:11.5px">${tr('Centang berkas yang ingin dimasukkan')}</span>
      </div>

      <!-- Daftar Berkas Checkbox -->
      <div style="max-height: 240px; overflow-y: auto; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--bg); display: flex; flex-direction: column">
        ${displayFiles.map(f => `
          <label style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--border);cursor:pointer;font-size:12.5px">
            <input type="checkbox" class="rn-zip-item-chk" data-rn-zip-id="${f.id}" ${f.selected ? 'checked' : ''}>
            <span style="font-family:var(--mono);flex:1;word-break:break-all">${esc(f.name)}</span>
            <span style="color:var(--muted);font-size:11px;flex:none">${formatFileSize(f.size)}</span>
          </label>
        `).join('')}
      </div>

      <!-- Footer Modal Ekstraksi -->
      <div class="rn-actions-top" style="justify-content:space-between;margin-top:12px">
        <button class="btn btn-sec" data-pop-close>${tr('Batal')}</button>
        <button class="btn btn-pri" id="rn-zip-confirm-extract" ${selectedCount === 0 ? 'disabled style="opacity:.5"' : ''}>
          ${tr('Ekstrak & Muat ({n} Berkas)', { n: selectedCount })}
        </button>
      </div>
    </div>
  `;

  openPop(html);
}

/**
 * Membuka File System Access Directory Picker (jika didukung)
 */
async function bukaFolderPicker() {
  if ('showDirectoryPicker' in window) {
    try {
      const handle = await window.showDirectoryPicker();
      renamerState.directoryHandle = handle;
      const loaded = [];
      for await (const entry of handle.values()) {
        if (entry.kind === 'file') {
          const file = await entry.getFile();
          const exif = await ekstrakExifItem(file);
          const id3 = await ekstrakId3Item(file);
          loaded.push(
            createRenamerItem({
              originalName: file.name,
              size: file.size,
              lastModified: file.lastModified,
              path: handle.name || '',
              file,
              meta: { handle: entry, exif, id3 },
            })
          );
        }
      }
      renamerState.files = sortFiles(loaded, renamerState.sortBy);
      toast(tr('{n} berkas berhasil dimuat dari folder!', { n: loaded.length }));
      return renderRenamerScreen();
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  const inp = document.getElementById('rn-folder-input');
  if (inp) inp.click();
}

/**
 * Membuka pemilih berkas biasa
 */
function pilihBerkasBiasa() {
  const inp = document.getElementById('rn-file-input');
  if (inp) inp.click();
}

/**
 * Menangani pemilihan file dari input
 */
async function prosesInputFiles(fileList) {
  if (!fileList || fileList.length === 0) return;
  const regularFiles = [];

  for (let i = 0; i < fileList.length; i++) {
    const f = fileList[i];
    const isZip = f.name.toLowerCase().endsWith('.zip');

    if (isZip) {
      try {
        const buf = await f.arrayBuffer();
        const extracted = await extractZip(buf);
        if (extracted && extracted.length > 0) {
          bukaModalSeleksiZip(f.name, extracted);
          return;
        } else {
          toast(tr('Arsip ZIP kosong atau tidak dapat diekstrak'));
        }
      } catch (err) {
        console.error(err);
        toast(tr('Gagal membaca berkas ZIP'));
      }
    } else {
      const exif = await ekstrakExifItem(f);
      const id3 = await ekstrakId3Item(f);
      regularFiles.push(
        createRenamerItem({
          originalName: f.name,
          size: f.size,
          lastModified: f.lastModified,
          path: f.webkitRelativePath || '',
          file: f,
          meta: { exif, id3 },
        })
      );
    }
  }

  if (regularFiles.length > 0) {
    renamerState.files = sortFiles([...renamerState.files, ...regularFiles], renamerState.sortBy);
    toast(tr('Berhasil memuat {n} berkas!', { n: regularFiles.length }));
    renderRenamerScreen();
  }
}

/**
 * Eksekusi ganti nama di browser (Download file ZIP atau Direct FileSystem API)
 */
export async function terapkanGantiNama() {
  const pipelineRes = jalankanPipeline();

  if (pipelineRes.hasErrors) {
    toast(tr('Ada konflik nama berkas atau nama tidak valid. Mohon perbaiki aturan terlebih dahulu.'));
    return;
  }

  const toRename = pipelineRes.items.filter(x => x.status === FILE_STATUS.OK);
  if (toRename.length === 0) {
    toast(tr('Tidak ada nama berkas yang perlu diubah.'));
    return;
  }

  // Fase 4 (R4.3): Jika item berasal dari Ekosistem Hara (Musik / Studio Foto / Studio Piksel), ubah nama langsung!
  const ecoItems = toRename.filter(x => x.meta && x.meta.ecosystem && x.meta.ecoId);
  if (ecoItems.length > 0 && ecoItems.length === toRename.length) {
    const jenis = ecoItems[0].meta.ecosystem;
    renamerState.undoStack.push({
      files: renamerState.files.map(f => ({ ...f })),
      rules: renamerState.rules.map(r => cloneRule(r)),
      folderPattern: renamerState.folderPattern || '',
      timestamp: Date.now(),
      changedCount: toRename.length,
    });
    if (renamerState.undoStack.length > 15) renamerState.undoStack.shift();

    let updated = 0;
    if (jenis === 'musik') {
      const m = await import('../musik/simpan.js?v=20261216024527');
      for (const item of ecoItems) {
        const cleanTitle = parseFileName(item.newName).baseName || item.newName;
        m.perbaruiLagu(item.meta.ecoId, { nama: cleanTitle });
        updated++;
      }
    } else if (jenis === 'foto') {
      const f = await import('../foto/simpan.js?v=20261216024527');
      for (const item of ecoItems) {
        const cleanTitle = parseFileName(item.newName).baseName || item.newName;
        f.ubahNamaProyek(item.meta.ecoId, cleanTitle);
        updated++;
      }
    } else if (jenis === 'pixel') {
      const px = await import('../pixel/simpan.js?v=20261216024527');
      for (const item of ecoItems) {
        const pr = await px.muatProyek(item.meta.ecoId);
        if (pr) {
          pr.nama = parseFileName(item.newName).baseName || item.newName;
          await px.simpanProyek(pr);
          updated++;
        }
      }
    }

    for (const item of ecoItems) {
      const target = renamerState.files.find(fl => fl.id === item.id);
      if (target) {
        const parsed = parseFileName(item.newName);
        target.originalName = item.newName;
        target.baseName = parsed.baseName;
        target.ext = parsed.ext;
        target.manualName = '';
      }
    }
    toast(tr('Berhasil memperbarui nama {n} item langsung di Hara!', { n: updated }));
    return renderRenamerScreen();
  }

  // Jika kita punya direct Directory Handle (File System API) — mendukung subfolder!
  if (renamerState.directoryHandle && 'move' in FileSystemFileHandle.prototype) {
    try {
      let success = 0;
      for (const item of toRename) {
        if (item.meta && item.meta.handle) {
          if (item.targetFolder && typeof renamerState.directoryHandle.getDirectoryHandle === 'function') {
            let dir = renamerState.directoryHandle;
            for (const seg of item.targetFolder.split('/')) {
              dir = await dir.getDirectoryHandle(seg, { create: true });
            }
            await item.meta.handle.move(dir, item.newName);
          } else {
            await item.meta.handle.move(item.newName);
          }
          const target = renamerState.files.find(f => f.id === item.id);
          if (target) {
            const parsed = parseFileName(item.newName);
            target.originalName = item.newName;
            target.baseName = parsed.baseName;
            target.ext = parsed.ext;
            if (item.targetFolder) target.path = item.targetFolder;
            target.manualName = '';
          }
          success++;
        }
      }
      toast(tr('Berhasil mengubah langsung {n} berkas di dalam folder!', { n: success }));
      renamerState.files = sortFiles(renamerState.files, renamerState.sortBy);
      return renderRenamerScreen();
    } catch (e) {
      console.warn('Direct move unsupported or denied, fallback to ZIP', e);
    }
  }

  // Fallback: Kemas seluruh file terpilih ke ZIP (termasuk struktur Auto-Organize Subfolder!)
  try {
    toast(tr('Sedang mengemas berkas ke dalam ZIP...'));
    const zipEntries = [];
    const activeItems = pipelineRes.items.filter(x => x.status !== FILE_STATUS.SKIPPED);
    for (const item of activeItems) {
      let contentBlob = item.file;
      if (!contentBlob) {
        contentBlob = new Blob([`Contoh dummy ${item.newName}`], { type: 'text/plain' });
      }
      const buf = await contentBlob.arrayBuffer();
      zipEntries.push({
        name: item.fullTargetPath || item.newName,
        data: buf,
        lastModified: item.lastModified,
      });
    }

    const zipBlob = await createZipBlob(zipEntries);
    const targetZipName = (renamerState.exportZipName || 'Arsip_Terganti_Nama.zip').trim();
    const finalZipName = targetZipName.toLowerCase().endsWith('.zip') ? targetZipName : `${targetZipName}.zip`;

    unduh(finalZipName, zipBlob, 'application/zip');

    // Simpan history untuk Undo multi-langkah (maks 15 sesi)
    renamerState.undoStack.push({
      files: renamerState.files.map(f => ({ ...f })),
      rules: renamerState.rules.map(r => cloneRule(r)),
      folderPattern: renamerState.folderPattern || '',
      changedCount: toRename.length,
      timestamp: Date.now(),
    });
    if (renamerState.undoStack.length > 15) renamerState.undoStack.shift();

    // K26: catat setiap berkas yang namanya berubah untuk log CSV
    const waktuLog = new Date().toISOString();
    const jumlahAturan = renamerState.rules.filter(r => r.enabled).length;
    for (const it of activeItems) {
      const dest = it.fullTargetPath || it.newName;
      if (dest !== it.originalName) {
        renamerState.log.push({ waktu: waktuLog, dari: it.originalName, ke: dest, aturan: jumlahAturan });
      }
    }
    renamerState.log = renamerState.log.slice(-MAKS_LOG);
    simpanLogSoon();

    // Update in-memory state nama berkas
    activeItems.forEach(it => {
      const target = renamerState.files.find(f => f.id === it.id);
      if (target) {
        target.originalName = it.newName;
        target.baseName = it.calculatedBaseName;
        target.ext = it.calculatedExt;
        if (it.targetFolder) target.path = it.targetFolder;
        target.manualName = '';
      }
    });

    toast(tr('Arsip "{name}" berhasil diunduh!', { name: finalZipName }));
    renderRenamerScreen();
  } catch (err) {
    console.error(err);
    toast(tr('Gagal mengemas ZIP: ') + err.message);
  }
}

/**
 * Unduh langsung paket ZIP tanpa mengubah memori aktif (mendukung subfolder)
 */
async function unduhArsipZip() {
  const pipelineRes = jalankanPipeline();

  if (pipelineRes.hasErrors) {
    toast(tr('Ada konflik nama berkas atau nama tidak valid. Mohon selesaikan terlebih dahulu.'));
    return;
  }

  try {
    toast(tr('Sedang membuat arsip ZIP...'));
    const finalZipName = await pantauProses('renamer',async progres=>{
      const zipEntries = [];
      const activeItems = pipelineRes.items.filter(x => x.status !== FILE_STATUS.SKIPPED);
      for (const item of activeItems) {
        let contentBlob = item.file;
        if (!contentBlob) {
          contentBlob = new Blob([`Dummy ${item.newName}`], { type: 'text/plain' });
        }
        const buf = await contentBlob.arrayBuffer();
        progres(zipEntries.length+1,activeItems.length+1);
        zipEntries.push({
          name: item.fullTargetPath || item.newName,
          data: buf,
          lastModified: item.lastModified,
        });
      }

      const zipBlob = await createZipBlob(zipEntries);
      const targetZipName = (renamerState.exportZipName || 'Arsip_Terganti_Nama.zip').trim();
      const finalZipName = targetZipName.toLowerCase().endsWith('.zip') ? targetZipName : `${targetZipName}.zip`;

      unduh(finalZipName, zipBlob, 'application/zip');
      return finalZipName;
    });
    toast(tr('Arsip "{name}" berhasil diunduh!', { name: finalZipName }));
  } catch (e) {
    console.error(e);
    toast(tr('Gagal mengunduh ZIP: ') + e.message);
  }
}

/**
 * Dialog Kustomisasi Nama File ZIP Target
 */
function bukaDialogKustomNamaZip() {
  const current = renamerState.exportZipName || 'Arsip_Terganti_Nama.zip';
  const html = `
    <div class="rn-modal-box">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <h3 class="rn-modal-title">${tr('Ubah Nama Berkas ZIP')}</h3>
        <button class="btn btn-sec" data-pop-close style="height:28px;padding:0 8px;font-size:11px">✕</button>
      </div>
      <p style="font-size:13px;color:var(--muted);margin:0">
        ${tr('Tentukan nama berkas .zip saat Anda mengklik tombol "Unduh ZIP".')}
      </p>
      <div class="rn-field">
        <label>${tr('Nama Berkas ZIP:')}</label>
        <input type="text" class="rn-input-text" id="rn-zip-name-input" value="${esc(current)}" placeholder="Misal: Foto_Liburan_Bali_2026.zip" autofocus>
      </div>
      <div class="rn-actions-top" style="justify-content: flex-end; margin-top: 10px">
        <button class="btn btn-sec" data-pop-close>${tr('Batal')}</button>
        <button class="btn btn-pri" id="rn-save-zip-name-btn">${tr('Simpan Nama ZIP')}</button>
      </div>
    </div>
  `;
  openPop(html);
}

/**
 * Dialog Tambah Aturan Baru
 */
function bukaDialogTambahAturan() {
  const options = Object.entries(RULE_METADATA).map(([key, meta]) => `
    <button class="rn-type-card" data-rn-add-type="${key}">
      <div class="rn-type-card-title">
        <svg class="ico" style="width:16px;height:16px;color:var(--accent)"><use href="#${meta.icon}"/></svg>
        ${meta.label}
      </div>
      <div class="rn-type-card-desc">${meta.desc}</div>
    </button>
  `).join('');

  const html = `
    <div class="rn-modal-box">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <h3 class="rn-modal-title">${tr('Pilih Jenis Aturan')}</h3>
        <button class="btn btn-sec" data-pop-close style="height:28px;padding:0 8px;font-size:11px">✕</button>
      </div>
      <div class="rn-type-grid">
        ${options}
      </div>
    </div>
  `;
  openPop(html);
}

/**
 * Dialog Resep Cepat & Preset
 */
function bukaDialogPresets() {
  const customList = muatCustomPresets();
  const presetsHtml = DEFAULT_PRESETS.map(p => `
    <button class="rn-preset-card" data-rn-apply-preset="${p.id}">
      <div class="rn-preset-card-title">${p.name}</div>
      <div class="rn-preset-card-desc">${p.desc}</div>
    </button>
  `).join('');

  const customPresetsHtml = customList.length === 0 ? '' : `
    <div style="font-weight:700;font-size:13px;color:var(--muted);margin-top:16px;text-transform:uppercase;letter-spacing:.05em">
      ${tr('Resep Tersimpan Saya')}
    </div>
    <div class="rn-preset-grid" style="margin-top:6px">
      ${customList.map(p => `
        <div class="rn-preset-card" style="display:flex;align-items:center;justify-content:space-between">
          <div style="cursor:pointer;flex:1" data-rn-apply-custom-preset="${p.id}">
            <div class="rn-preset-card-title">${esc(p.name)}</div>
            <div class="rn-preset-card-desc">${p.rules.length} ${tr('aturan')}</div>
          </div>
          <button class="rn-btn-micro" data-rn-del-preset="${p.id}" style="color:var(--danger)" title="${tr('Hapus resep')}">
            <svg class="ico" style="width:13px;height:13px"><use href="#i-trash"/></svg>
          </button>
        </div>
      `).join('')}
    </div>
  `;

  const html = `
    <div class="rn-modal-box" style="max-width: 600px">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <h3 class="rn-modal-title">${tr('Resep Cepat')}</h3>
        <button class="btn btn-sec" data-pop-close style="height:28px;padding:0 8px;font-size:11px">✕</button>
      </div>
      <div class="rn-preset-grid">
        ${presetsHtml}
      </div>
      ${customPresetsHtml}
    </div>
  `;
  openPop(html);
}

/**
 * Dialog Simpan Susunan Aturan Aktif sebagai Preset Baru
 */
function bukaDialogSimpanPreset() {
  if (renamerState.rules.length === 0) {
    toast(tr('Tambahkan minimal 1 aturan untuk disimpan sebagai resep'));
    return;
  }
  const html = `
    <div class="rn-modal-box">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <h3 class="rn-modal-title">${tr('Simpan Resep Aturan')}</h3>
        <button class="btn btn-sec" data-pop-close style="height:28px;padding:0 8px;font-size:11px">✕</button>
      </div>
      <p style="font-size:13px;color:var(--muted);margin:0">${tr('Simpan kombinasi aturan saat ini agar bisa dipakai kembali kapan saja.')}</p>
      <div class="rn-field">
        <label>${tr('Nama Resep:')}</label>
        <input type="text" class="rn-input-text" id="rn-preset-name-in" placeholder="${tr('Misal: Format Foto Dokumentasi')}" autofocus>
      </div>
      <div class="rn-actions-top" style="justify-content:flex-end;margin-top:10px">
        <button class="btn btn-sec" data-pop-close>${tr('Batal')}</button>
        <button class="btn btn-pri" id="rn-save-preset-confirm">${tr('Simpan Resep')}</button>
      </div>
    </div>
  `;
  openPop(html);
}

/**
 * Dialog Ekspor Skrip Shell (.sh / .ps1 / .bat) & Peta Perubahan (CSV / JSON) — R3.3
 */
export function bukaDialogEksporSkrip(fmt = renamerState.scriptFormat || 'sh') {
  renamerState.scriptFormat = fmt;
  const pipelineRes = jalankanPipeline();
  if (pipelineRes.hasErrors) {
    toast(tr('Perbaiki konflik atau nama tidak valid sebelum mengekspor skrip.'));
    return;
  }
  const hasil = buatSkripRename(pipelineRes.items, fmt);
  const tabs = [
    ['sh', 'Bash (.sh)'],
    ['ps1', 'PowerShell (.ps1)'],
    ['bat', 'Windows (.bat)'],
    ['csv', 'Peta CSV'],
    ['json', 'Peta JSON'],
  ];

  const html = `
    <div class="rn-modal-box" style="max-width:640px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title">${tr('Ekspor Skrip Shell & Peta Perubahan')}</h3>
        <button class="btn btn-sec" data-pop-close style="height:28px;padding:0 8px;font-size:11px">✕</button>
      </div>
      <p style="font-size:12.5px;color:var(--muted);margin:0">
        ${tr('Jalankan langsung di folder lokal untuk berkas besar tanpa mengunggah atau mengemas ZIP.')}
      </p>
      <div class="rn-filter-tabs">
        ${tabs.map(([k, lbl]) => `
          <button type="button" class="rn-filter-btn ${fmt === k ? 'active' : ''}" data-rn-script-fmt="${k}">${lbl}</button>
        `).join('')}
      </div>
      <pre class="rn-script-pre" id="rn-script-preview">${esc(hasil.konten)}</pre>
      <div class="rn-actions-top" style="justify-content:space-between;width:100%">
        <span style="font-size:11.5px;color:var(--muted);font-family:var(--mono)">${esc(hasil.namaBerkas)} · ${hasil.jumlahAksi} ${tr('aksi')}</span>
        <div class="rn-actions-top">
          <button type="button" class="btn btn-sec" data-rn-act="copy-script">${tr('Salin')}</button>
          <button type="button" class="btn btn-pri" data-rn-act="download-script">${tr('Unduh Berkas')}</button>
        </div>
      </div>
    </div>
  `;
  openPop(html);
}

/**
 * Dialog Riwayat Sesi & Undo Multi-Langkah (R3.3)
 */
function bukaDialogUndo() {
  if (renamerState.undoStack.length === 0) return;
  const riwayat = renamerState.undoStack
    .map((snap, idx) => ({ snap, idx }))
    .reverse();

  const html = `
    <div class="rn-modal-box" style="max-width:520px">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <h3 class="rn-modal-title">${tr('Riwayat Sesi & Undo')}</h3>
        <button class="btn btn-sec" data-pop-close style="height:28px;padding:0 8px;font-size:11px">✕</button>
      </div>
      <p style="font-size:12.5px;color:var(--muted);margin:0">
        ${tr('Pilih titik sesi di bawah ini untuk memulihkan nama berkas & aturan sebelumnya.')}
      </p>
      <div class="rn-undo-list">
        ${riwayat.map(({ snap, idx }, pos) => {
          const jam = new Date(snap.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          return `
            <div class="rn-undo-row">
              <div>
                <div class="rn-undo-title">${tr('Sesi')} #${idx + 1}${pos === 0 ? ` · <span>${tr('Terbaru')}</span>` : ''}</div>
                <div class="rn-undo-meta">${jam} · ${snap.files.length} ${tr('berkas')}${snap.changedCount ? ` · ${snap.changedCount} ${tr('diubah')}` : ''}</div>
              </div>
              <button type="button" class="btn btn-sec rn-btn-sm" data-rn-undo-idx="${idx}">${tr('Pulihkan')}</button>
            </div>
          `;
        }).join('')}
      </div>
      <div class="rn-actions-top" style="justify-content:flex-end;margin-top:6px">
        <button class="btn btn-sec" data-pop-close>${tr('Tutup')}</button>
        <button class="btn btn-pri" id="rn-undo-confirm">${tr('Undo Langkah Terakhir')}</button>
      </div>
    </div>
  `;
  openPop(html);
}

function pulihkanUndoKeIndeks(idx) {
  if (idx < 0 || idx >= renamerState.undoStack.length) return;
  const target = renamerState.undoStack[idx];
  renamerState.undoStack = renamerState.undoStack.slice(0, idx);
  if (target) {
    renamerState.files = target.files;
    renamerState.rules = target.rules;
    if (typeof target.folderPattern === 'string') renamerState.folderPattern = target.folderPattern;
    closeAll();
    toast(tr('Perubahan nama berhasil dibatalkan (Undo)!'));
    renderRenamerScreen();
  }
}

function batalkanGantiNamaKonfirmasi() {
  pulihkanUndoKeIndeks(renamerState.undoStack.length - 1);
}

/**
 * Inisialisasi Modul Bulk Renamer
 */
export const renamerModule = {
  id: 'renamer',
  label: 'Bulk Renamer',
  icon: 'i-edit',
  init() {
    muatKv(KUNCI_LOG).then(v => {
      if (Array.isArray(v) && renamerState.log.length === 0) renamerState.log = v.slice(-MAKS_LOG);
    });
    registerViews({
      renamer: () => {
        const pipelineRes = jalankanPipeline();
        return renamerView(bangunViewState(pipelineRes), pipelineRes);
      },
    });

    onAfterRender(() => {
      if (cur !== 'renamer') return;
      // Dropzone event binding
      const dz = document.getElementById('rn-dropzone');
      if (dz) {
        dz.addEventListener('dragover', e => {
          e.preventDefault();
          dz.classList.add('dragover');
        });
        dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
        dz.addEventListener('drop', e => {
          e.preventDefault();
          dz.classList.remove('dragover');
          if (e.dataTransfer && e.dataTransfer.files) {
            prosesInputFiles(e.dataTransfer.files);
          }
        });
      }
    });

    // Delegasi Event Klik Global Modul Renamer
    document.addEventListener('click', e => {
      const actBtn = e.target.closest('[data-rn-act]');
      if (actBtn) {
        const act = actBtn.dataset.rnAct;
        const id = actBtn.dataset.rnId;

        // Aksi Sumber Berkas
        if (act === 'pick-files') return pilihBerkasBiasa();
        if (act === 'pick-folder') return bukaFolderPicker();
        if (act === 'demo') return muatBerkasDemo();
        if (act === 'import-hara-notes') return imporCatatanHara();
        if (act === 'clear-files') {
          bersihkanSemuaThumbnail();
          renamerState.files = [];
          renamerState.extFilter = 'all';
          renamerState.editingFileId = null;
          renamerState.dismissedSuggestions = false;
          renamerState.dismissedFlashFillKey = '';
          renamerState.dupHashes.clear();
          renamerState.ecosystemSource = null;
          toast(tr('Daftar berkas dikosongkan'));
          return renderRenamerScreen();
        }

        // Aksi Toolbar Alat Cerdas (mengangkat alat.js langsung ke layar Renamer)
        if (act === 'tool-flashfill') {
          muatRenamerAlat().then(m => m.bukaBelajarContoh(renamerAlatCtx()));
          return;
        }
        if (act === 'tool-regex') {
          muatRenamerAlat().then(m => m.bukaRegex(renamerAlatCtx()));
          return;
        }
        if (act === 'tool-conditions') {
          muatRenamerAlat().then(m => m.bukaSyaratAturan(renamerAlatCtx()));
          return;
        }
        if (act === 'tool-duplicates') {
          muatRenamerAlat().then(m => m.bukaDuplikat(renamerAlatCtx()));
          return;
        }
        if (act === 'tool-export-recipe') {
          muatRenamerAlat().then(m => m.eksporResep(renamerAlatCtx()));
          return;
        }
        if (act === 'tool-import-recipe') {
          muatRenamerAlat().then(m => m.pilihResepUntukImpor(renamerAlatCtx()));
          return;
        }

        // Aksi Aturan & Preset
        if (act === 'add-rule') return bukaDialogTambahAturan();
        if (act === 'presets') return bukaDialogPresets();
        if (act === 'save-preset') return bukaDialogSimpanPreset();
        if (act === 'config-zip-name') return bukaDialogKustomNamaZip();
        if (act === 'undo') return bukaDialogUndo();
        if (act === 'export-zip') return unduhArsipZip();
        if (act === 'apply-rename') return terapkanGantiNama();
        if (act === 'export-script') return bukaDialogEksporSkrip(renamerState.scriptFormat || 'sh');
        if (act === 'copy-script') {
          const pre = document.getElementById('rn-script-preview');
          const teks = pre ? pre.textContent : '';
          if (teks && navigator?.clipboard?.writeText) {
            navigator.clipboard.writeText(teks).then(() => toast(tr('Skrip disalin ke papan klip'))).catch(() => toast(tr('Gagal menyalin')));
          }
          return;
        }
        if (act === 'download-script') {
          const res = buatSkripRename(jalankanPipeline().items, renamerState.scriptFormat || 'sh');
          unduh(res.namaBerkas, new Blob([res.konten], { type: res.mime }), res.mime);
          toast(tr('Berkas skrip berhasil diunduh!'));
          return;
        }
        if (act === 'load-more') {
          renamerState.visibleLimit = (renamerState.visibleLimit || 120) + 120;
          updateLivePreviewOnly();
          return;
        }
        if (act === 'import-ecosystem') return bukaDialogEkosistemHara();
        if (act === 'dismiss-sug') {
          renamerState.dismissedSuggestions = true;
          updateLivePreviewOnly();
          return;
        }
        if (act === 'dismiss-ff') {
          const { flashFill } = hitungSmartAssistState();
          if (flashFill && flashFill.key) renamerState.dismissedFlashFillKey = flashFill.key;
          updateLivePreviewOnly();
          return;
        }
        if (act === 'scan-dup-deep') {
          pindaiDuplikatMendalam();
          return;
        }
        if (act === 'clear-rules') {
          renamerState.rules = [];
          renamerState.collapsedRules = {};
          toast(tr('Semua aturan dihapus'));
          return renderRenamerScreen();
        }

        // Seleksi berkas massal & keluarkan satu berkas
        if (act === 'select-all') {
          renamerState.files.forEach(f => { f.selected = true; });
          updateLivePreviewOnly();
          return;
        }
        if (act === 'select-changed') {
          const prev = runPipeline(
            renamerState.files.map(f => ({ ...f, selected: true })),
            renamerState.rules,
            { collisionStrategy: renamerState.collisionStrategy, groups: renamerState.groups || {} }
          );
          const berubahIds = new Set(prev.items.filter(x => x.status === FILE_STATUS.OK).map(x => x.id));
          renamerState.files.forEach(f => { f.selected = berubahIds.has(f.id); });
          updateLivePreviewOnly();
          return;
        }
        if (act === 'invert-select') {
          renamerState.files.forEach(f => { f.selected = f.selected === false; });
          updateLivePreviewOnly();
          return;
        }
        if (act === 'remove-file' && id) {
          renamerState.files = renamerState.files.filter(f => f.id !== id);
          if (renamerState.editingFileId === id) renamerState.editingFileId = null;
          return renderRenamerScreen();
        }

        // Impor file .txt / .csv untuk aturan LIST_RENAME
        if (act === 'import-list-file' && id) {
          const inp = document.createElement('input');
          inp.type = 'file';
          inp.accept = '.txt,.csv,text/plain,text/csv';
          inp.onchange = async () => {
            const file = inp.files?.[0];
            if (!file) return;
            try {
              const txt = await file.text();
              const rule = renamerState.rules.find(r => r.id === id);
              if (rule) {
                rule.params.listText = txt;
                toast(tr('Daftar nama dimuat dari berkas'));
                renderRenamerScreen();
              }
            } catch {
              toast(tr('Gagal membaca berkas daftar'));
            }
          };
          inp.click();
          return;
        }

        // Inline Manual Override per berkas
        if (act === 'edit-manual' && id) {
          renamerState.editingFileId = id;
          updateLivePreviewOnly();
          const inp = document.querySelector(`[data-rn-manual-in="${id}"]`);
          if (inp) { inp.focus(); inp.select(); }
          return;
        }
        if (act === 'cancel-manual') {
          renamerState.editingFileId = null;
          updateLivePreviewOnly();
          return;
        }
        if (act === 'save-manual' && id) {
          const inp = document.querySelector(`[data-rn-manual-in="${id}"]`);
          const val = (inp ? inp.value : '').trim();
          const target = renamerState.files.find(f => f.id === id);
          if (target) target.manualName = val;
          renamerState.editingFileId = null;
          updateLivePreviewOnly();
          return;
        }
        if (act === 'clear-manual' && id) {
          const target = renamerState.files.find(f => f.id === id);
          if (target) target.manualName = '';
          updateLivePreviewOnly();
          toast(tr('Nama berkas dikembalikan ke otomatis'));
          return;
        }

        // Operasi geser baris file manual
        if (act === 'file-up' && id) {
          const idx = renamerState.files.findIndex(f => f.id === id);
          if (idx > 0) {
            const temp = renamerState.files[idx];
            renamerState.files[idx] = renamerState.files[idx - 1];
            renamerState.files[idx - 1] = temp;
            updateLivePreviewOnly();
            return;
          }
        }
        if (act === 'file-down' && id) {
          const idx = renamerState.files.findIndex(f => f.id === id);
          if (idx < renamerState.files.length - 1) {
            const temp = renamerState.files[idx];
            renamerState.files[idx] = renamerState.files[idx + 1];
            renamerState.files[idx + 1] = temp;
            updateLivePreviewOnly();
            return;
          }
        }

        // Operasi per aturan (lipat/buka, duplikat, hapus, geser)
        if (act === 'toggle-collapse' && id) {
          renamerState.collapsedRules[id] = !renamerState.collapsedRules[id];
          return renderRenamerScreen();
        }
        if (act === 'dup-rule' && id) {
          const idx = renamerState.rules.findIndex(r => r.id === id);
          if (idx >= 0) {
            const copy = cloneRule(renamerState.rules[idx]);
            renamerState.rules.splice(idx + 1, 0, copy);
            toast(tr('Aturan diduplikasi'));
            return renderRenamerScreen();
          }
        }
        if (act === 'del-rule' && id) {
          renamerState.rules = renamerState.rules.filter(r => r.id !== id);
          return renderRenamerScreen();
        }
        if (act === 'move-up' && id) {
          const idx = renamerState.rules.findIndex(r => r.id === id);
          if (idx > 0) {
            const temp = renamerState.rules[idx];
            renamerState.rules[idx] = renamerState.rules[idx - 1];
            renamerState.rules[idx - 1] = temp;
            return renderRenamerScreen();
          }
        }
        if (act === 'move-down' && id) {
          const idx = renamerState.rules.findIndex(r => r.id === id);
          if (idx < renamerState.rules.length - 1) {
            const temp = renamerState.rules[idx];
            renamerState.rules[idx] = renamerState.rules[idx + 1];
            renamerState.rules[idx + 1] = temp;
            return renderRenamerScreen();
          }
        }
      }

      // Simpan Nama ZIP Kustom
      if (e.target && e.target.id === 'rn-save-zip-name-btn') {
        const inp = document.getElementById('rn-zip-name-input');
        const val = (inp ? inp.value : '').trim();
        if (val) {
          renamerState.exportZipName = val;
          closeAll();
          toast(tr('Nama berkas ZIP diperbarui: ') + val);
          updateLivePreviewOnly();
        }
        return;
      }

      // Kategori Filter dalam Dialog ZIP
      const zipCatBtn = e.target.closest('[data-rn-zip-cat]');
      if (zipCatBtn && _pendingZipExtract) {
        _pendingZipExtract.selectedCategory = zipCatBtn.dataset.rnZipCat;
        renderModalSeleksiZipContent();
        return;
      }

      // Checkbox Pilih Semua dalam Dialog ZIP
      if (e.target && e.target.id === 'rn-zip-select-all' && _pendingZipExtract) {
        const checked = e.target.checked;
        _pendingZipExtract.files.forEach(f => { f.selected = checked; });
        renderModalSeleksiZipContent();
        return;
      }

      // Checkbox per item dalam Dialog ZIP
      const itemChk = e.target.closest('.rn-zip-item-chk');
      if (itemChk && _pendingZipExtract) {
        const id = itemChk.dataset.rnZipId;
        const target = _pendingZipExtract.files.find(f => f.id === id);
        if (target) {
          target.selected = itemChk.checked;
          renderModalSeleksiZipContent();
        }
        return;
      }

      // Konfirmasi Ekstrak Berkas Terpilih dari ZIP
      if (e.target && e.target.id === 'rn-zip-confirm-extract' && _pendingZipExtract) {
        const selected = _pendingZipExtract.files.filter(f => f.selected);
        const newItems = [];
        for (const zf of selected) {
          const zBlob = new Blob([zf.data]);
          const exif = /\.(jpe?g)$/i.test(zf.name) ? parseExif(zf.data) : null;
          const id3 = /\.(mp3|m4a|flac|wav)$/i.test(zf.name) ? parseId3(zf.data) : null;
          newItems.push(
            createRenamerItem({
              originalName: zf.name,
              size: zf.size,
              lastModified: zf.lastModified,
              path: _pendingZipExtract.zipName,
              file: zBlob,
              meta: { exif, id3 },
            })
          );
        }

        renamerState.files = sortFiles([...renamerState.files, ...newItems], renamerState.sortBy);
        const count = newItems.length;
        const zipName = _pendingZipExtract.zipName;
        _pendingZipExtract = null;
        closeAll();
        toast(tr('Berhasil mengekstrak {n} berkas dari {name}', { n: count, name: zipName }));
        renderRenamerScreen();
        return;
      }

      // Konfirmasi Undo & Undo Multi-Langkah ke indeks tertentu
      if (e.target && e.target.id === 'rn-undo-confirm') {
        return batalkanGantiNamaKonfirmasi();
      }
      const undoIdxBtn = e.target.closest('[data-rn-undo-idx]');
      if (undoIdxBtn) {
        const idx = parseInt(undoIdxBtn.dataset.rnUndoIdx, 10);
        if (!isNaN(idx)) pulihkanUndoKeIndeks(idx);
        return;
      }

      // Ganti tab format di Dialog Ekspor Skrip
      const scriptFmtBtn = e.target.closest('[data-rn-script-fmt]');
      if (scriptFmtBtn) {
        bukaDialogEksporSkrip(scriptFmtBtn.dataset.rnScriptFmt || 'sh');
        return;
      }

      // Preset Auto-Organize Subfolder 1-ketuk
      const folderPresetBtn = e.target.closest('[data-rn-folder-preset]');
      if (folderPresetBtn) {
        renamerState.folderPattern = folderPresetBtn.dataset.rnFolderPreset || '';
        const fIn = document.getElementById('rn-folder-pattern');
        if (fIn) fIn.value = renamerState.folderPattern;
        if (renamerState.folderPattern && renamerState.previewMode !== 'tree') {
          // Biarkan mode saat ini, tapi chip folder langsung tampil live
        }
        renderRenamerScreen();
        return;
      }

      // Ganti Mode Pratinjau (Daftar Diff ↔ Pohon Folder)
      const pModeBtn = e.target.closest('[data-rn-pmode]');
      if (pModeBtn) {
        renamerState.previewMode = pModeBtn.dataset.rnPmode === 'tree' ? 'tree' : 'list';
        renderRenamerScreen();
        return;
      }

      // Perbaikan Konflik 1-Ketuk dari Panel Inspeksi Konflik
      const fixConflictBtn = e.target.closest('[data-rn-fix-conflict]');
      if (fixConflictBtn) {
        renamerState.collisionStrategy = fixConflictBtn.dataset.rnFixConflict || 'auto-number-parens';
        const sel = document.getElementById('rn-collision-select');
        if (sel) sel.value = renamerState.collisionStrategy;
        updateLivePreviewOnly();
        toast(tr('Strategi penyelesaian konflik diterapkan'));
        return;
      }

      // Fase 4 (R4.3): Terapkan Saran Resep Cerdas 1-Ketuk
      const sugBtn = e.target.closest('[data-rn-apply-sug]');
      if (sugBtn) {
        const idx = parseInt(sugBtn.dataset.rnApplySug, 10);
        const list = sarankanResepOtomatis(renamerState.files);
        const sug = list[idx];
        if (sug) {
          if (sug.presetId) {
            const preset = DEFAULT_PRESETS.find(p => p.id === sug.presetId);
            if (preset) renamerState.rules = preset.rules.map(r => createRule(r.type, r.params));
          }
          if (sug.folderPattern) {
            renamerState.folderPattern = sug.folderPattern;
          }
          toast(tr('Saran cerdas "{name}" diterapkan!', { name: tr(sug.label) }));
          renderRenamerScreen();
        }
        return;
      }

      // Fase 4 (R4.1): Terapkan Aturan Flash Fill Inline ke Seluruh Antrean
      const ffBtn = e.target.closest('[data-rn-apply-ff]');
      if (ffBtn) {
        const idx = parseInt(ffBtn.dataset.rnApplyFf, 10);
        const { flashFill } = hitungSmartAssistState();
        const kand = flashFill && flashFill.kandidat ? flashFill.kandidat[idx] : null;
        if (kand && kand.rule) {
          renamerState.rules.push(createRule(kand.rule.type, kand.rule.params));
          renamerState.files.forEach(f => { f.manualName = ''; });
          renamerState.dismissedFlashFillKey = '';
          toast(tr('Pola Flash Fill diterapkan ke semua berkas!'));
          renderRenamerScreen();
        }
        return;
      }

      // Fase 4 (R4.2): Aksi Pembersihan Duplikat 1-Ketuk langsung di Antrean
      const dupActBtn = e.target.closest('[data-rn-dup-act]');
      if (dupActBtn) {
        const aksi = dupActBtn.dataset.rnDupAct;
        const dupInfo = analisisDuplikatAntrean(renamerState.files, renamerState.dupHashes);
        const res = terapkanAksiDuplikat(renamerState.files, dupInfo.groups, aksi);
        renamerState.files = res.files;
        if (aksi === 'keep-best') toast(tr('{n} salinan duplikat dilewati (kualitas terbaik disimpan)', { n: res.affected }));
        else if (aksi === 'tag-dup') toast(tr('{n} salinan duplikat ditandai [DUP]', { n: res.affected }));
        else if (aksi === 'remove-dup') toast(tr('{n} salinan duplikat dikeluarkan dari antrean', { n: res.affected }));
        renderRenamerScreen();
        return;
      }

      // Fase 4 (R4.3): Impor dari Ekosistem Hara
      const ecoBtn = e.target.closest('[data-rn-eco]');
      if (ecoBtn) {
        const src = ecoBtn.dataset.rnEco;
        closeAll();
        if (src === 'notes') imporCatatanHara();
        else if (src === 'musik') imporMusikHara();
        else if (src === 'foto') imporStudioFotoHara();
        else if (src === 'pixel') imporStudioPikselHara();
        return;
      }

      // Konfirmasi Simpan Preset
      if (e.target && e.target.id === 'rn-save-preset-confirm') {
        const nameIn = document.getElementById('rn-preset-name-in');
        const name = (nameIn ? nameIn.value : '').trim();
        if (!name) {
          toast(tr('Nama resep tidak boleh kosong'));
          return;
        }
        const customList = muatCustomPresets();
        customList.push({
          id: 'custom-' + Date.now(),
          name,
          rules: renamerState.rules.map(r => ({ type: r.type, params: { ...r.params } })),
        });
        simpanCustomPresets(customList);
        closeAll();
        toast(tr('Resep "{name}" berhasil disimpan!', { name }));
        return;
      }

      // Terapkan Custom Preset
      const customPresetBtn = e.target.closest('[data-rn-apply-custom-preset]');
      if (customPresetBtn) {
        closeAll();
        const pId = customPresetBtn.dataset.rnApplyCustomPreset;
        const customList = muatCustomPresets();
        const p = customList.find(x => x.id === pId);
        if (p) {
          renamerState.rules = p.rules.map(r => createRule(r.type, r.params));
          toast(tr('Resep "{name}" diterapkan!', { name: p.name }));
          return renderRenamerScreen();
        }
      }

      // Hapus Custom Preset
      const delPresetBtn = e.target.closest('[data-rn-del-preset]');
      if (delPresetBtn) {
        const pId = delPresetBtn.dataset.rnDelPreset;
        let customList = muatCustomPresets();
        customList = customList.filter(x => x.id !== pId);
        simpanCustomPresets(customList);
        toast(tr('Resep dihapus'));
        bukaDialogPresets();
        return;
      }

      // Filter tabs
      const filterBtn = e.target.closest('[data-rn-filter]');
      if (filterBtn) {
        renamerState.filter = filterBtn.dataset.rnFilter;
        updateLivePreviewOnly();
        return;
      }

      // Filter ekstensi dinamis
      const extBtn = e.target.closest('[data-rn-ext]');
      if (extBtn) {
        renamerState.extFilter = extBtn.dataset.rnExt || 'all';
        updateLivePreviewOnly();
        return;
      }

      // Segmented tab mobile (Aturan / Pratinjau)
      const mTabBtn = e.target.closest('[data-rn-mtab]');
      if (mTabBtn) {
        renamerState.mobileTab = mTabBtn.dataset.rnMtab || 'rules';
        const ws = document.querySelector('.rn-workspace');
        if (ws) ws.dataset.rnMtabActive = renamerState.mobileTab;
        document.querySelectorAll('[data-rn-mtab]').forEach(b => {
          const on = b.dataset.rnMtab === renamerState.mobileTab;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        return;
      }

      // Quick Actions 1-ketuk tambah aturan
      const quickBtn = e.target.closest('[data-rn-quick]');
      if (quickBtn) {
        const type = quickBtn.dataset.rnQuick;
        const baru = createRule(type);
        renamerState.rules.push(baru);
        renamerState.collapsedRules[baru.id] = false;
        toast(tr('Aturan baru ditambahkan'));
        return renderRenamerScreen();
      }

      // Tambah tipe aturan dari modal
      const addTypeBtn = e.target.closest('[data-rn-add-type]');
      if (addTypeBtn) {
        closeAll();
        const type = addTypeBtn.dataset.rnAddType;
        renamerState.rules.push(createRule(type));
        toast(tr('Aturan baru ditambahkan'));
        return renderRenamerScreen();
      }

      // Terapkan preset dari modal
      const presetBtn = e.target.closest('[data-rn-apply-preset]');
      if (presetBtn) {
        closeAll();
        const pId = presetBtn.dataset.rnApplyPreset;
        const preset = DEFAULT_PRESETS.find(p => p.id === pId);
        if (preset) {
          renamerState.rules = preset.rules.map(r => createRule(r.type, r.params));
          toast(tr('Resep "{name}" diterapkan!', { name: preset.name }));
          return renderRenamerScreen();
        }
      }

      // Sisip token ke input pattern
      const tokenChip = e.target.closest('[data-rn-insert-token]');
      if (tokenChip) {
        const token = tokenChip.dataset.rnInsertToken;
        const targetRuleId = tokenChip.dataset.rnTargetRule;
        const input = targetRuleId
          ? document.querySelector(`[data-rn-param="pattern"][data-rn-id="${targetRuleId}"]`)
          : document.querySelector('[data-rn-param="pattern"]');
        if (input) {
          const startPos = input.selectionStart ?? input.value.length;
          const endPos = input.selectionEnd ?? input.value.length;
          const prevVal = input.value;
          input.value = prevVal.slice(0, startPos) + token + prevVal.slice(endPos);
          input.selectionStart = input.selectionEnd = startPos + token.length;
          input.focus();
          const ruleId = input.dataset.rnId;
          const rule = renamerState.rules.find(r => r.id === ruleId);
          if (rule) {
            rule.params.pattern = input.value;
          }
          updateLivePreviewOnly();
        }
        return;
      }

      // Preset format tanggal cepat untuk SMART_DATE
      const fmtChip = e.target.closest('[data-rn-set-fmt]');
      if (fmtChip) {
        const fmt = fmtChip.dataset.rnSetFmt;
        const ruleId = fmtChip.dataset.rnTargetRule;
        const rule = renamerState.rules.find(r => r.id === ruleId);
        const inp = document.querySelector(`[data-rn-param="format"][data-rn-id="${ruleId}"]`);
        if (rule) rule.params.format = fmt;
        if (inp) inp.value = fmt;
        updateLivePreviewOnly();
        return;
      }

      // Sisip fragmen {1}, {2}, {-1} untuk SPLIT_REORDER
      const fragChip = e.target.closest('[data-rn-insert-frag]');
      if (fragChip) {
        const frag = fragChip.dataset.rnInsertFrag;
        const ruleId = fragChip.dataset.rnTargetRule;
        const inp = document.querySelector(`[data-rn-param="template"][data-rn-id="${ruleId}"]`);
        const rule = renamerState.rules.find(r => r.id === ruleId);
        if (inp && rule) {
          const startPos = inp.selectionStart ?? inp.value.length;
          const endPos = inp.selectionEnd ?? inp.value.length;
          inp.value = inp.value.slice(0, startPos) + frag + inp.value.slice(endPos);
          inp.selectionStart = inp.selectionEnd = startPos + frag.length;
          inp.focus();
          rule.params.template = inp.value;
          updateLivePreviewOnly();
        }
        return;
      }
    });

    // Tangani perubahan parameter aturan secara langsung (Live Input tanpa reload DOM)
    document.addEventListener('input', e => {
      const inp = e.target.closest('[data-rn-param]');
      if (inp) {
        const id = inp.dataset.rnId;
        const paramName = inp.dataset.rnParam;
        const rule = renamerState.rules.find(r => r.id === id);
        if (rule) {
          if (paramName === 'start' || paramName === 'count' || paramName === 'index' || paramName === 'step' || paramName === 'offsetHours') {
            const numVal = parseInt(inp.value, 10);
            rule.params[paramName] = isNaN(numVal) ? (paramName === 'step' ? 1 : 0) : numVal;
          } else {
            rule.params[paramName] = inp.value;
          }
          jadwalkanUpdateLive();
        }
        return;
      }

      // Input pola Auto-Organize Subfolder
      if (e.target && e.target.id === 'rn-folder-pattern') {
        renamerState.folderPattern = e.target.value;
        jadwalkanUpdateLive();
        return;
      }

      // Filter pencarian Live Preview
      if (e.target && e.target.id === 'rn-search-preview') {
        renamerState.searchQuery = e.target.value;
        renamerState.visibleLimit = 120;
        jadwalkanUpdateLive();
        return;
      }
    });

    document.addEventListener('change', e => {
      // Checkbox parameter
      const boolInp = e.target.closest('[data-rn-param-bool]');
      if (boolInp) {
        const id = boolInp.dataset.rnId;
        const paramName = boolInp.dataset.rnParamBool;
        const rule = renamerState.rules.find(r => r.id === id);
        if (rule) {
          rule.params[paramName] = boolInp.checked;
          updateLivePreviewOnly();
        }
      }

      // Select parameter di dalam aturan
      const selectInp = e.target.closest('select[data-rn-param]');
      if (selectInp) {
        const id = selectInp.dataset.rnId;
        const paramName = selectInp.dataset.rnParam;
        const rule = renamerState.rules.find(r => r.id === id);
        if (rule) {
          if (paramName === 'digits') {
            rule.params[paramName] = parseInt(selectInp.value, 10) || 1;
          } else {
            rule.params[paramName] = selectInp.value;
          }
          // Jika select mengubah posisi/mode/style yang memunculkan/menyembunyikan field lain
          if (paramName === 'position' || paramName === 'mode' || paramName === 'style') {
            renderRenamerScreen();
          } else {
            updateLivePreviewOnly();
          }
        }
      }

      // Pre-sorting select
      if (e.target && e.target.id === 'rn-sort-select') {
        renamerState.sortBy = e.target.value;
        renamerState.files = sortFiles(renamerState.files, renamerState.sortBy);
        renderRenamerScreen();
      }

      // Toggle collision strategy selector
      if (e.target && e.target.id === 'rn-collision-select') {
        renamerState.collisionStrategy = e.target.value;
        updateLivePreviewOnly();
      }

      // Toggle pilih/lewati berkas
      const fileToggle = e.target.closest('[data-rn-act="toggle-file"]');
      if (fileToggle) {
        const id = fileToggle.dataset.rnId;
        const f = renamerState.files.find(x => x.id === id);
        if (f) {
          f.selected = fileToggle.checked;
          updateLivePreviewOnly();
        }
      }

      // Toggle aktifkan/nonaktifkan aturan
      const toggle = e.target.closest('[data-rn-act="toggle-rule"]');
      if (toggle) {
        const id = toggle.dataset.rnId;
        const rule = renamerState.rules.find(r => r.id === id);
        if (rule) {
          rule.enabled = toggle.checked;
          const card = toggle.closest('.rn-rule-item');
          if (card) {
            if (rule.enabled) card.classList.remove('disabled');
            else card.classList.add('disabled');
          }
          updateLivePreviewOnly();
        }
      }

      // File & Folder input change
      if (e.target && (e.target.id === 'rn-file-input' || e.target.id === 'rn-folder-input')) {
        prosesInputFiles(e.target.files);
        e.target.value = '';
      }
    });

    // Enter / Escape pada input Manual Override
    document.addEventListener('keydown', e => {
      const mIn = e.target.closest?.('[data-rn-manual-in]');
      if (!mIn) return;
      const id = mIn.dataset.rnManualIn;
      if (e.key === 'Enter') {
        e.preventDefault();
        const target = renamerState.files.find(f => f.id === id);
        if (target) target.manualName = mIn.value.trim();
        renamerState.editingFileId = null;
        updateLivePreviewOnly();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        renamerState.editingFileId = null;
        updateLivePreviewOnly();
      }
    });

    // Drag-to-Reorder untuk Kartu Aturan ([data-rn-rrow]) & Kartu Berkas ([data-rn-frow]) + Dropzone
    let dragKind = null; // 'rule' | 'file'
    let dragId = null;

    document.addEventListener('dragstart', e => {
      if (cur !== 'renamer') return;
      const rRow = e.target.closest?.('[data-rn-rrow]');
      if (rRow) {
        dragKind = 'rule';
        dragId = rRow.dataset.rnRrow;
        rRow.classList.add('rn-dragging');
        try { e.dataTransfer?.setData('text/plain', dragId); } catch {}
        return;
      }
      const fRow = e.target.closest?.('[data-rn-frow]');
      if (fRow) {
        dragKind = 'file';
        dragId = fRow.dataset.rnFrow;
        fRow.classList.add('rn-dragging');
        try { e.dataTransfer?.setData('text/plain', dragId); } catch {}
      }
    });

    document.addEventListener('dragover', e => {
      const dz = e.target.closest('#rn-dropzone') || e.target.closest('#rn-dz');
      if (dz) {
        e.preventDefault();
        dz.classList.add('dragover');
        return;
      }
      if (dragKind === 'rule' && dragId) {
        const rRow = e.target.closest?.('[data-rn-rrow]');
        if (rRow && rRow.dataset.rnRrow !== dragId) {
          e.preventDefault();
          document.querySelectorAll('.rn-rule-item.rn-drag-over').forEach(x => x.classList.remove('rn-drag-over'));
          rRow.classList.add('rn-drag-over');
        }
      } else if (dragKind === 'file' && dragId) {
        const fRow = e.target.closest?.('[data-rn-frow]');
        if (fRow && fRow.dataset.rnFrow !== dragId) {
          e.preventDefault();
          document.querySelectorAll('.rn-file-card.rn-drag-over').forEach(x => x.classList.remove('rn-drag-over'));
          fRow.classList.add('rn-drag-over');
        }
      }
    });

    document.addEventListener('dragleave', e => {
      const dz = e.target.closest('#rn-dropzone') || e.target.closest('#rn-dz');
      if (dz) dz.classList.remove('dragover');
    });

    document.addEventListener('drop', e => {
      const dz = e.target.closest('#rn-dropzone') || e.target.closest('#rn-dz');
      if (dz) {
        e.preventDefault();
        dz.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files) {
          prosesInputFiles(e.dataTransfer.files);
        }
        return;
      }
      if (dragKind === 'rule' && dragId) {
        const rRow = e.target.closest?.('[data-rn-rrow]');
        const targetId = rRow?.dataset?.rnRrow;
        const fromId = dragId;
        dragKind = null; dragId = null;
        if (targetId && targetId !== fromId) {
          e.preventDefault();
          const fromIdx = renamerState.rules.findIndex(r => r.id === fromId);
          const toIdx = renamerState.rules.findIndex(r => r.id === targetId);
          if (fromIdx >= 0 && toIdx >= 0) {
            const [moved] = renamerState.rules.splice(fromIdx, 1);
            renamerState.rules.splice(toIdx, 0, moved);
            renderRenamerScreen();
          }
        }
        return;
      }
      if (dragKind === 'file' && dragId) {
        const fRow = e.target.closest?.('[data-rn-frow]');
        const targetId = fRow?.dataset?.rnFrow;
        const fromId = dragId;
        dragKind = null; dragId = null;
        if (targetId && targetId !== fromId) {
          e.preventDefault();
          const fromIdx = renamerState.files.findIndex(f => f.id === fromId);
          const toIdx = renamerState.files.findIndex(f => f.id === targetId);
          if (fromIdx >= 0 && toIdx >= 0) {
            const [moved] = renamerState.files.splice(fromIdx, 1);
            renamerState.files.splice(toIdx, 0, moved);
            updateLivePreviewOnly();
          }
        }
      }
    });

    document.addEventListener('dragend', () => {
      dragKind = null;
      dragId = null;
      document.querySelectorAll('.rn-dragging, .rn-drag-over').forEach(el => {
        el.classList.remove('rn-dragging', 'rn-drag-over');
      });
    });
  },
};
