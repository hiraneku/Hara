/**
 * Core Rule Engine & Collision Detection — Hara Bulk Renamer (Fase 2)
 *
 * Murni komputasi logika (Pure Functions, zero-DOM dependencies).
 * Menjalankan rantai aturan (pipeline) terhadap daftar berkas secara berurutan,
 * memvalidasi integritas sistem berkas OS, dan menyelesaikan tabrakan nama.
 */

import { cocokGrupDanKondisi } from './lanjutan.js?v=20261214230810';
import {
  RULE_TYPES,
  FILE_STATUS,
  ILLEGAL_CHARS_REGEX,
  parseFileName,
  sanitizeFileName,
  formatFileSize,
} from './model.js?v=20261214230810';
import {
  formatAngkaPro,
  hashPendek,
  ekstrakTanggalDariNama,
  formatTanggalPola,
  pecahDanSusun,
  uraiDaftarNama,
  transliterasiRomaji,
  keAsciiBersih,
  buatSlugPro,
  terapkanPetaGanti,
  formatDurasiSingkat,
  segmenFolder,
} from './mesin-pro.js?v=20261214230810';
import { sanitasiJalurFolder } from './organisasi.js?v=20261214230810';

/**
 * Daftar nama terlarang yang diproteksi sistem operasi (Windows, DOS, FAT32):
 * CON, PRN, AUX, NUL, COM1-COM9, LPT1-LPT9 (dengan atau tanpa ekstensi).
 */
export const WINDOWS_RESERVED_NAMES = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
]);

/**
 * Batas panjang karakter nama berkas standar pada sebagian besar sistem berkas (255 karakter).
 */
export const MAX_FILENAME_LENGTH = 255;

/**
 * Memeriksa apakah nama dasar berkas termasuk nama sistem yang direservasi.
 * @param {string} baseName
 * @returns {boolean}
 */
export function isReservedFileName(baseName = '') {
  const clean = String(baseName || '').trim().toLowerCase();
  return WINDOWS_RESERVED_NAMES.has(clean);
}

/**
 * Format string ke berbagai jenis case/kapitalisasi.
 */
export function formatCase(text = '', format = 'lower') {
  if (!text) return '';
  switch (format) {
    case 'lower':
      return text.toLowerCase();
    case 'upper':
      return text.toUpperCase();
    case 'title':
      return text.replace(/\b(\w)/g, char => char.toUpperCase());
    case 'sentence':
      return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
    case 'camel': {
      const words = text
        .replace(/[-_]+/g, ' ')
        .replace(/[^\w\s\u00C0-\u024F\u1E00-\u1EFF]/g, '')
        .trim()
        .split(/\s+/);
      return words
        .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
        .join('');
    }
    case 'kebab':
      return text
        .replace(/([a-z\d])([A-Z])/g, '$1-$2')
        .replace(/[\s_]+/g, '-')
        .replace(/[^\w\-\u00C0-\u024F\u1E00-\u1EFF]/g, '')
        .toLowerCase()
        .replace(/--+/g, '-')
        .replace(/^-|-$/g, '');
    case 'snake':
      return text
        .replace(/([a-z\d])([A-Z])/g, '$1_$2')
        .replace(/[\s-]+/g, '_')
        .replace(/[^\w_\u00C0-\u024F\u1E00-\u1EFF]/g, '')
        .toLowerCase()
        .replace(/__+/g, '_')
        .replace(/^_|_$/g, '');
    default:
      return text;
  }
}

/**
 * Mengurutkan daftar berkas sebelum rantai aturan diterapkan (Pre-sorting).
 * Menggunakan Natural Sort (memahami urutan angka seperti file1, file2, file10).
 *
 * @param {Array<RenamerFileItem>} files
 * @param {string} sortBy - 'name-asc' | 'name-desc' | 'date-asc' | 'date-desc' | 'size-asc' | 'size-desc'
 * @returns {Array<RenamerFileItem>}
 */
export function sortFiles(files = [], sortBy = 'name-asc') {
  const cloned = [...files];
  switch (sortBy) {
    case 'name-asc':
      return cloned.sort((a, b) =>
        a.originalName.localeCompare(b.originalName, undefined, { numeric: true, sensitivity: 'base' })
      );
    case 'name-desc':
      return cloned.sort((a, b) =>
        b.originalName.localeCompare(a.originalName, undefined, { numeric: true, sensitivity: 'base' })
      );
    case 'date-asc':
      return cloned.sort((a, b) => (a.lastModified || 0) - (b.lastModified || 0));
    case 'date-desc':
      return cloned.sort((a, b) => (b.lastModified || 0) - (a.lastModified || 0));
    case 'size-asc':
      return cloned.sort((a, b) => (a.size || 0) - (b.size || 0));
    case 'size-desc':
      return cloned.sort((a, b) => (b.size || 0) - (a.size || 0));
    default:
      return cloned;
  }
}

/**
 * Mengganti token dinamis ({name}, {num}, {date}, {time}, {ext}, {size}, {parent}, dll.) dalam pola.
 */
export function parseTokens(pattern, { name, ext, index, count, lastModified, size = 0, path, meta = {}, digits = 2, startNum = 1 }) {
  // Gunakan tanggal asli EXIF kamera jika tersedia, fallback ke lastModified
  const exifDate = meta && meta.exif && meta.exif.date ? meta.exif.date : null;
  const d = exifDate instanceof Date ? exifDate : new Date(lastModified || Date.now());

  const yyyy = String(d.getFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');

  const dateStr = `${yyyy}-${mm}-${dd}`;
  const timeStr = `${hh}-${min}-${ss}`;

  const numVal = startNum + index;
  const numPadded = String(numVal).padStart(digits, '0');
  const cleanExt = (ext || '').replace(/^\./, '');
  const sizeStr = formatFileSize(size);

  const cameraStr = meta && meta.exif && (meta.exif.model || meta.exif.make)
    ? `${meta.exif.make || ''} ${meta.exif.model || ''}`.trim().replace(/\s+/g, '_')
    : 'Camera';

  const id3 = meta && meta.id3 ? meta.id3 : {};
  const artistStr = id3.artist || 'Unknown_Artist';
  const titleStr = id3.title || name || 'Unknown_Title';
  const albumStr = id3.album || 'Unknown_Album';
  const trackStr = id3.track ? String(id3.track).padStart(2, '0') : numPadded;

  /* K3 · token foto & audio tambahan. Bila data tidak ada → 'unknown'
     (seperti Unknown_Artist) supaya nama tetap valid dan terlihat jelas. */
  const ex = meta && meta.exif ? meta.exif : {};
  const isoStr = ex.iso ? String(ex.iso) : 'unknown';
  const apertureStr = ex.fnumber ? 'f' + Number(ex.fnumber.toFixed(1)) : 'unknown';
  const focalStr = ex.focal ? Math.round(ex.focal) + 'mm' : 'unknown';
  const shutterStr = !ex.exposure ? 'unknown'
    : ex.exposure < 1 ? `1-${Math.round(1 / ex.exposure)}s` : `${Number(ex.exposure.toFixed(1))}s`;
  const widthStr = ex.width ? String(ex.width) : 'unknown';
  const heightStr = ex.height ? String(ex.height) : 'unknown';
  const resStr = ex.width && ex.height ? `${ex.width}x${ex.height}` : 'unknown';
  const genreStr = id3.genre ? String(id3.genre).replace(/\s+/g, '_') : 'unknown';

  /* Fase 2 · Token metadata & hash/acak tambahan */
  const orientStr = ex.width && ex.height
    ? (ex.width > ex.height ? 'landscape' : ex.width < ex.height ? 'portrait' : 'square')
    : 'unknown';
  const mpStr = ex.width && ex.height
    ? `${((ex.width * ex.height) / 1e6).toFixed(1)}MP`
    : 'unknown';
  const durationStr = formatDurasiSingkat(id3.duration || meta.duration);
  const folder1Str = segmenFolder(path, 1);
  const folder2Str = segmenFolder(path, 2);
  const seedHash = `${name || ''}|${cleanExt}|${size}|${lastModified || 0}|${index}`;
  const hash6Str = hashPendek(seedHash, 6, 16);
  const rand4Str = hashPendek(`r:${seedHash}:${count}`, 4, 36);

  return pattern
    .replace(/\{iso\}/gi, isoStr)
    .replace(/\{aperture\}/gi, apertureStr)
    .replace(/\{shutter\}/gi, shutterStr)
    .replace(/\{focal\}/gi, focalStr)
    .replace(/\{res\}/gi, resStr)
    .replace(/\{width\}/gi, widthStr)
    .replace(/\{height\}/gi, heightStr)
    .replace(/\{orient\}/gi, orientStr)
    .replace(/\{megapixel\}/gi, mpStr)
    .replace(/\{duration\}/gi, durationStr)
    .replace(/\{folder1\}/gi, folder1Str)
    .replace(/\{folder2\}/gi, folder2Str)
    .replace(/\{sha6\}/gi, hash6Str)
    .replace(/\{hash6\}/gi, hash6Str)
    .replace(/\{rand4\}/gi, rand4Str)
    .replace(/\{genre\}/gi, genreStr)
    .replace(/\{name\}/gi, name || '')
    .replace(/\{ext\}/gi, cleanExt)
    .replace(/\{num\}/gi, numPadded)
    .replace(/\{index\}/gi, String(index + 1))
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{time\}/gi, timeStr)
    .replace(/\{year\}/gi, yyyy)
    .replace(/\{yy\}/gi, yy)
    .replace(/\{month\}/gi, mm)
    .replace(/\{day\}/gi, dd)
    .replace(/\{hour\}/gi, hh)
    .replace(/\{min\}/gi, min)
    .replace(/\{size\}/gi, sizeStr)
    .replace(/\{camera\}/gi, cameraStr)
    .replace(/\{artist\}/gi, artistStr)
    .replace(/\{title\}/gi, titleStr)
    .replace(/\{album\}/gi, albumStr)
    .replace(/\{track\}/gi, trackStr)
    .replace(/\{parent\}/gi, path || '')
    .replace(/\{total\}/gi, String(count || 1));
}

/**
 * Menerapkan satu aturan transformasi pada nama berkas.
 * @param {Object} state - { baseName: string, ext: string }
 * @param {Object} rule - Aturan yang akan diterapkan
 * @param {number} index - Indeks urutan berkas dalam antrean (0-based)
 * @param {number} totalCount - Total berkas
 * @param {Object} meta - Metadata berkas (lastModified, size, path, dll.)
 * @returns {{ baseName: string, ext: string }}
 */
export function applyRule(state, rule, index, totalCount, meta = {}) {
  if (!rule || !rule.enabled) return state;

  let { baseName, ext } = state;
  const p = rule.params || {};

  switch (rule.type) {
    case RULE_TYPES.REPLACE: {
      const { find = '', replaceWith = '', isRegex = false, matchCase = false, matchAll = true } = p;
      if (!find) break;
      try {
        if (isRegex) {
          const flags = (matchAll ? 'g' : '') + (matchCase ? '' : 'i');
          const regex = new RegExp(find, flags);
          // Mendukung capture group regex ($1, $2, dll.)
          baseName = baseName.replace(regex, replaceWith);
        } else {
          if (matchAll) {
            const flags = matchCase ? 'g' : 'gi';
            const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            baseName = baseName.replace(new RegExp(escaped, flags), () => replaceWith);
          } else {
            const idx = matchCase ? baseName.indexOf(find) : baseName.toLowerCase().indexOf(find.toLowerCase());
            if (idx !== -1) {
              baseName = baseName.slice(0, idx) + replaceWith + baseName.slice(idx + find.length);
            }
          }
        }
      } catch (err) {
        // Regex invalid: abaikan agar tidak merusak alur eksekusi
      }
      break;
    }

    case RULE_TYPES.INSERT: {
      const { text = '', position = 'prefix', index: posIndex = 0, pivotText = '' } = p;
      if (!text) break;
      if (position === 'prefix') {
        baseName = text + baseName;
      } else if (position === 'suffix') {
        baseName = baseName + text;
      } else if (position === 'index') {
        const idx = Math.max(0, Math.min(posIndex, baseName.length));
        baseName = baseName.slice(0, idx) + text + baseName.slice(idx);
      } else if (position === 'after' && pivotText) {
        const idx = baseName.indexOf(pivotText);
        if (idx !== -1) {
          const target = idx + pivotText.length;
          baseName = baseName.slice(0, target) + text + baseName.slice(target);
        }
      } else if (position === 'before' && pivotText) {
        const idx = baseName.indexOf(pivotText);
        if (idx !== -1) {
          baseName = baseName.slice(0, idx) + text + baseName.slice(idx);
        }
      }
      break;
    }

    case RULE_TYPES.NUMBERING: {
      const {
        start = 1,
        step = 1,
        digits = 2,
        style = 'arabic',
        position = 'suffix',
        index: posIndex = 0,
        prefix = '_',
        suffix = '',
      } = p;
      const effIdx = typeof meta.ruleIndex === 'number' ? meta.ruleIndex : index;
      const currentNumber = Number(start) + effIdx * (Number(step) || 1);
      const formattedNum = prefix + formatAngkaPro(currentNumber, { style, digits }) + suffix;

      if (position === 'prefix') {
        baseName = formattedNum + baseName;
      } else if (position === 'suffix') {
        baseName = baseName + formattedNum;
      } else if (position === 'replace') {
        baseName = formattedNum;
      } else if (position === 'index') {
        const idx = Math.max(0, Math.min(posIndex, baseName.length));
        baseName = baseName.slice(0, idx) + formattedNum + baseName.slice(idx);
      }
      break;
    }

    case RULE_TYPES.CASE: {
      const { target = 'base', format = 'lower' } = p;
      if (target === 'base' || target === 'all') {
        baseName = formatCase(baseName, format);
      }
      if (target === 'ext' || target === 'all') {
        if (ext) {
          const cleanExt = ext.startsWith('.') ? ext.slice(1) : ext;
          ext = '.' + formatCase(cleanExt, format);
        }
      }
      break;
    }

    case RULE_TYPES.TRIM: {
      const { mode = 'spaces', count = 0, chars = '' } = p;
      if (mode === 'spaces') {
        baseName = baseName.replace(/\s+/g, ' ').trim();
      } else if (mode === 'start' && count > 0) {
        baseName = baseName.slice(count);
      } else if (mode === 'end' && count > 0) {
        baseName = baseName.slice(0, Math.max(0, baseName.length - count));
      } else if (mode === 'both' && count > 0) {
        baseName = baseName.slice(count, Math.max(count, baseName.length - count));
      } else if (mode === 'chars' && chars) {
        const escaped = chars.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regStart = new RegExp(`^[${escaped}]+`, 'g');
        const regEnd = new RegExp(`[${escaped}]+$`, 'g');
        baseName = baseName.replace(regStart, '').replace(regEnd, '');
      }
      break;
    }

    case RULE_TYPES.EXTENSION: {
      const { mode = 'lower', newExt = '' } = p;
      if (mode === 'lower') {
        ext = ext.toLowerCase();
      } else if (mode === 'upper') {
        ext = ext.toUpperCase();
      } else if (mode === 'change' && newExt) {
        ext = newExt.startsWith('.') ? newExt : '.' + newExt;
      } else if (mode === 'remove') {
        ext = '';
      }
      break;
    }

    case RULE_TYPES.CLEAN: {
      const { sanitizeOS = true, removeWebSpam = true, collapseSpaces = true, removeBrackets = false } = p;
      if (removeWebSpam) {
        baseName = baseName
          .replace(/%20/gi, ' ')
          .replace(/%28/gi, '(')
          .replace(/%29/gi, ')')
          .replace(/%5B/gi, '[')
          .replace(/%5D/gi, ']')
          .replace(/%2B/gi, '+');
      }
      if (removeBrackets) {
        baseName = baseName.replace(/\[.*?\]|\(.*?\)|{.*?}/g, '').trim();
      }
      if (collapseSpaces) {
        baseName = baseName.replace(/[\s_]+/g, ' ').trim();
      }
      if (sanitizeOS) {
        baseName = sanitizeFileName(baseName, '_');
      }
      break;
    }

    case RULE_TYPES.NORMALIZE: {
      const { form = 'nfc' } = p;
      if (form === 'strip') {
        baseName = baseName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
      } else if (form === 'nfkc') {
        baseName = baseName.normalize('NFKC');
      } else {
        baseName = baseName.normalize('NFC');
      }
      break;
    }

    case RULE_TYPES.TOKEN: {
      const { pattern = '{name}_{num}', startNum = 1, digits = 2 } = p;
      baseName = parseTokens(pattern, {
        name: baseName,
        ext,
        index,
        count: totalCount,
        lastModified: meta.lastModified,
        size: meta.size,
        path: meta.path,
        meta,
        digits,
        startNum,
      });
      break;
    }

    case RULE_TYPES.SMART_DATE: {
      const {
        source = 'auto',
        format = 'YYYY-MM-DD',
        offsetHours = 0,
        position = 'replace-detected',
        separator = '_',
      } = p;

      const det = ekstrakTanggalDariNama(baseName);
      const exifDate = meta?.exif?.date instanceof Date ? meta.exif.date : null;
      const mtimeDate = meta?.lastModified ? new Date(meta.lastModified) : null;

      let chosen = null;
      if (source === 'filename') chosen = det ? det.date : null;
      else if (source === 'exif') chosen = exifDate;
      else if (source === 'mtime') chosen = mtimeDate;
      else chosen = (det ? det.date : null) || exifDate || mtimeDate;

      if (!chosen) break;
      const formatted = formatTanggalPola(chosen, format, offsetHours);

      if (position === 'replace-detected' && det && det.matched) {
        baseName = baseName.replace(det.matched, formatted);
      } else if (position === 'prefix' || (position === 'replace-detected' && !det)) {
        baseName = `${formatted}${separator}${baseName}`;
      } else if (position === 'suffix') {
        baseName = `${baseName}${separator}${formatted}`;
      } else if (position === 'replace') {
        baseName = formatted;
      }
      break;
    }

    case RULE_TYPES.LIST_RENAME: {
      const { mode = 'replace', listText = '', separator = ' - ' } = p;
      if (!String(listText || '').trim()) break;
      const { lines, map } = uraiDaftarNama(listText, mode);
      if (mode === 'csv-map' && map) {
        const keyFull = `${baseName}${ext}`.toLowerCase();
        const keyBase = baseName.toLowerCase();
        const mapped = map.get(keyFull) || map.get(keyBase);
        if (mapped) {
          const parsed = parseFileName(mapped);
          if (parsed.ext) {
            baseName = parsed.baseName;
            ext = parsed.ext;
          } else {
            baseName = mapped;
          }
        }
      } else if (lines[index]) {
        const entry = lines[index];
        if (mode === 'prefix') baseName = `${entry}${separator}${baseName}`;
        else if (mode === 'suffix') baseName = `${baseName}${separator}${entry}`;
        else baseName = entry;
      }
      break;
    }

    case RULE_TYPES.SPLIT_REORDER: {
      const { delimiter = '_', template = '{2}_{1}', trimParts = true } = p;
      baseName = pecahDanSusun(baseName, { delimiter, template, trimParts });
      break;
    }

    case RULE_TYPES.TRANSLITERATE: {
      const { mode = 'slug', separator = '-', tableText = '', matchCase = false } = p;
      if (mode === 'slug') {
        const slug = buatSlugPro(baseName, separator);
        if (slug) baseName = slug;
      } else if (mode === 'ascii') {
        baseName = keAsciiBersih(baseName);
      } else if (mode === 'romaji') {
        baseName = transliterasiRomaji(baseName);
      } else if (mode === 'lookup') {
        baseName = terapkanPetaGanti(baseName, tableText, matchCase);
      }
      break;
    }
  }

  return { baseName, ext };
}

/**
 * Menjalankan seluruh pipeline aturan pada sekumpulan berkas.
 * Menghitung nama baru, memvalidasi integritas OS, dan mendeteksi tabrakan nama (konflik).
 *
 * @param {Array<RenamerFileItem>} fileItems
 * @param {Array<RenamerRule>} rules
 * @param {Object} [options={}] - Opsi lanjutan (collisionStrategy, dll.)
 * @returns {PipelineResult}
 */
export function runPipeline(fileItems = [], rules = [], options = {}) {
  const { collisionStrategy = 'warn', groups = {}, folderPattern = '' } = options;
  const cleanFolderPattern = String(folderPattern || '').trim();

  if (!Array.isArray(fileItems) || fileItems.length === 0) {
    return {
      items: [],
      total: 0,
      selectedCount: 0,
      skippedCount: 0,
      manualCount: 0,
      changedCount: 0,
      conflictCount: 0,
      invalidCount: 0,
      pathWarnCount: 0,
      conflictGroups: [],
      hasErrors: false,
    };
  }

  const totalCount = fileItems.length;
  const activeRules = rules.filter(r => r && r.enabled);
  const selectedTotal = fileItems.filter(it => it && it.selected !== false).length;

  const hitungFolderTujuan = (item, baseName, ext, index) => {
    if (!cleanFolderPattern) return '';
    const evaluated = parseTokens(cleanFolderPattern, {
      name: baseName,
      ext,
      index,
      count: selectedTotal,
      lastModified: item.lastModified,
      size: item.size,
      path: item.path,
      meta: {
        exif: item.meta ? item.meta.exif : null,
        id3: item.meta ? item.meta.id3 : null,
        duration: item.meta ? item.meta.duration : null,
      },
      digits: 2,
      startNum: 1,
    });
    return sanitasiJalurFolder(evaluated);
  };

  // 1. Eksekusi transformasi untuk tiap berkas (menghormati selected, manualName override, resetBy, & folderPattern)
  let activeIndex = 0;
  const resetCounters = new Map(); // key: `${rule.id}::${groupVal}` -> count
  const evaluatedItems = fileItems.map(item => {
    const isSelected = item.selected !== false;
    if (!isSelected) {
      return {
        ...item,
        selected: false,
        isManual: false,
        calculatedBaseName: item.baseName,
        calculatedExt: item.ext,
        newName: item.originalName,
        targetFolder: '',
        fullTargetPath: item.originalName,
        pathWarning: '',
        status: FILE_STATUS.SKIPPED,
        errorMsg: '',
      };
    }

    const index = activeIndex++;
    const manual = typeof item.manualName === 'string' ? item.manualName.trim() : '';
    if (manual) {
      const parsed = parseFileName(manual);
      const targetFolder = hitungFolderTujuan(item, parsed.baseName, parsed.ext, index);
      const fullTargetPath = targetFolder ? `${targetFolder}/${manual}` : manual;
      return {
        ...item,
        selected: true,
        isManual: true,
        calculatedBaseName: parsed.baseName,
        calculatedExt: parsed.ext,
        newName: manual,
        targetFolder,
        fullTargetPath,
        pathWarning: '',
        status: FILE_STATUS.UNCHANGED,
        errorMsg: '',
      };
    }

    let state = { baseName: item.baseName, ext: item.ext };

    const ctx = {
      name: item.baseName + item.ext,
      ext: item.ext,
      size: item.size || 0,
      mtime: item.lastModified || 0,
    };
    for (const rule of activeRules) {
      // K23: grup aturan dan kondisi per-aturan (lihat lanjutan.js)
      if (!cocokGrupDanKondisi(rule, ctx, groups)) continue;

      let ruleIndex = index;
      if (rule.type === RULE_TYPES.NUMBERING && rule.params) {
        const rb = rule.params.resetBy;
        if (rb === 'folder' || rb === 'ext') {
          const gVal = rb === 'folder'
            ? String(item.path || '').toLowerCase()
            : String(item.ext || '').toLowerCase();
          const cKey = `${rule.id}::${gVal}`;
          ruleIndex = resetCounters.get(cKey) || 0;
          resetCounters.set(cKey, ruleIndex + 1);
        }
      }

      state = applyRule(state, rule, index, selectedTotal, {
        ruleIndex,
        lastModified: item.lastModified,
        size: item.size,
        path: item.path,
        exif: item.meta ? item.meta.exif : null,
        id3: item.meta ? item.meta.id3 : null,
        duration: item.meta ? item.meta.duration : null,
      });
    }

    const calculatedName = `${state.baseName}${state.ext}`;
    const targetFolder = hitungFolderTujuan(item, state.baseName, state.ext, index);
    const fullTargetPath = targetFolder ? `${targetFolder}/${calculatedName}` : calculatedName;
    return {
      ...item,
      selected: true,
      isManual: false,
      calculatedBaseName: state.baseName,
      calculatedExt: state.ext,
      newName: calculatedName,
      targetFolder,
      fullTargetPath,
      pathWarning: '',
      status: FILE_STATUS.UNCHANGED,
      errorMsg: '',
    };
  });

  // 2. Validasi Integritas Sistem Berkas (lewati berkas SKIPPED)
  evaluatedItems.forEach(item => {
    if (item.status === FILE_STATUS.SKIPPED) return;

    // Validasi nama kosong
    if (!item.calculatedBaseName && !item.calculatedExt) {
      item.status = FILE_STATUS.INVALID;
      item.errorMsg = 'Nama berkas tidak boleh kosong';
      return;
    }

    // Validasi karakter terlarang OS (perbaikan bug: reset lastIndex pada regex /g!)
    ILLEGAL_CHARS_REGEX.lastIndex = 0;
    if (ILLEGAL_CHARS_REGEX.test(item.newName)) {
      item.status = FILE_STATUS.INVALID;
      item.errorMsg = 'Mengandung karakter terlarang sistem operasi (/ \\ : * ? " < > |)';
      return;
    }

    // Validasi panjang nama berkas & total jalur (> 255 karakter)
    const cekLen = Math.max(item.newName.length, (item.fullTargetPath || item.newName).length);
    if (cekLen > MAX_FILENAME_LENGTH) {
      item.status = FILE_STATUS.INVALID;
      item.errorMsg = `Nama atau jalur berkas terlalu panjang (${cekLen} huruf, batas maksimal 255)`;
      return;
    }
    if (cekLen > 200) {
      item.pathWarning = `Jalur cukup panjang (${cekLen}/255 karakter) — waspadai batas path Windows`;
    }

    // Validasi nama terproteksi sistem (Windows Reserved: CON, NUL, PRN, AUX, dll.)
    if (isReservedFileName(item.calculatedBaseName)) {
      item.status = FILE_STATUS.INVALID;
      item.errorMsg = `"${item.calculatedBaseName}" adalah nama terproteksi sistem operasi`;
      return;
    }

    // Validasi spasi/titik di akhir nama dasar atau nama berkas (rawan error di Windows)
    if (
      item.newName.endsWith(' ') ||
      item.newName.endsWith('.') ||
      item.calculatedBaseName.endsWith(' ') ||
      item.calculatedBaseName.endsWith('.')
    ) {
      item.status = FILE_STATUS.INVALID;
      item.errorMsg = 'Nama berkas atau nama dasar tidak boleh diakhiri tanda titik atau spasi';
      return;
    }
  });

  // 3. Deteksi Tabrakan Nama (menggunakan targetFolder jika Auto-Organize aktif)
  const keyFor = item => {
    const scope = cleanFolderPattern ? (item.targetFolder || '') : (item.path || '');
    return `${scope.toLowerCase()}///${item.newName.toLowerCase()}`;
  };

  const rebuildOccurrences = () => {
    const map = new Map();
    evaluatedItems.forEach(item => {
      if (item.status === FILE_STATUS.INVALID) return;
      const key = keyFor(item);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    });
    return map;
  };

  let nameOccurrences = rebuildOccurrences();

  // Opsi Auto-Resolve Tabrakan Nama Pro (Fase 3: 5 strategi!)
  const updateItemName = (item, newBase) => {
    item.calculatedBaseName = newBase;
    item.newName = `${item.calculatedBaseName}${item.calculatedExt}`;
    item.fullTargetPath = item.targetFolder ? `${item.targetFolder}/${item.newName}` : item.newName;
  };

  if (
    collisionStrategy === 'auto-number-parens' ||
    collisionStrategy === 'auto-number-underscore' ||
    collisionStrategy === 'auto-pad-3' ||
    collisionStrategy === 'auto-date-suffix'
  ) {
    nameOccurrences.forEach(group => {
      if (group.length <= 1) return;
      let seq = 0;
      const adaSkipped = group.some(x => x.status === FILE_STATUS.SKIPPED);
      group.forEach((item, idx) => {
        if (item.status === FILE_STATUS.SKIPPED) return;
        if (idx > 0 || adaSkipped) {
          seq++;
          let suffix = '';
          if (collisionStrategy === 'auto-number-parens') suffix = ` (${seq})`;
          else if (collisionStrategy === 'auto-number-underscore') suffix = `_${seq}`;
          else if (collisionStrategy === 'auto-pad-3') suffix = `_${String(seq).padStart(3, '0')}`;
          else if (collisionStrategy === 'auto-date-suffix') {
            const dt = new Date(item.lastModified || Date.now());
            const tag = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}`;
            suffix = seq === 1 ? `_${tag}` : `_${tag}_${seq}`;
          }
          updateItemName(item, `${item.calculatedBaseName}${suffix}`);
        }
      });
    });

    nameOccurrences = rebuildOccurrences();
  } else if (collisionStrategy === 'skip-conflict') {
    // Strategi aman: berkas pertama tetap jalan, berkas bentrok berikutnya dilewati
    nameOccurrences.forEach(group => {
      if (group.length <= 1) return;
      let keptFirst = group.some(x => x.status === FILE_STATUS.SKIPPED);
      group.forEach(item => {
        if (item.status === FILE_STATUS.SKIPPED) return;
        if (!keptFirst) {
          keptFirst = true;
          return;
        }
        item.status = FILE_STATUS.SKIPPED;
        item.newName = item.originalName;
        item.calculatedBaseName = item.baseName;
        item.calculatedExt = item.ext;
        item.targetFolder = '';
        item.fullTargetPath = item.originalName;
        item.errorMsg = 'Dilewati otomatis karena nama bentrok';
      });
    });
    nameOccurrences = rebuildOccurrences();
  }

  // 4. Kalkulasi Status, Daftar Grup Konflik, & Ringkasan Akhir
  let changedCount = 0;
  let conflictCount = 0;
  let invalidCount = 0;
  let skippedCount = 0;
  let manualCount = 0;
  let pathWarnCount = 0;
  const conflictGroupMap = new Map();

  evaluatedItems.forEach(item => {
    if (item.status === FILE_STATUS.SKIPPED) {
      skippedCount++;
      return;
    }
    if (item.isManual) manualCount++;
    if (item.pathWarning) pathWarnCount++;

    if (item.status === FILE_STATUS.INVALID) {
      invalidCount++;
      return;
    }

    const key = keyFor(item);
    const group = nameOccurrences.get(key) || [];

    if (group.length > 1) {
      item.status = FILE_STATUS.CONFLICT;
      item.errorMsg = `Tabrakan nama: ${group.length} berkas menghasilkan nama yang sama (${item.fullTargetPath || item.newName})`;
      conflictCount++;
      if (!conflictGroupMap.has(key)) {
        conflictGroupMap.set(key, {
          target: item.fullTargetPath || item.newName,
          items: group.map(g => ({ id: g.id, originalName: g.originalName })),
        });
      }
    } else if (item.newName !== item.originalName || Boolean(item.targetFolder)) {
      item.status = FILE_STATUS.OK;
      changedCount++;
    } else {
      item.status = FILE_STATUS.UNCHANGED;
    }
  });

  return {
    items: evaluatedItems,
    total: totalCount,
    selectedCount: totalCount - skippedCount,
    skippedCount,
    manualCount,
    changedCount,
    conflictCount,
    invalidCount,
    pathWarnCount,
    conflictGroups: [...conflictGroupMap.values()],
    hasErrors: conflictCount > 0 || invalidCount > 0,
  };
}
