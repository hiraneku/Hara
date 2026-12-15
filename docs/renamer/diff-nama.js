/**
 * Mesin Character-Level Diff, Kategori Berkas, & Ringkasan Aturan — Renamer V2 (Fase 1)
 *
 * 100% murni (zero-DOM), ringan, dan deterministik.
 */

import { RULE_TYPES } from './model.js?v=20261215050408';
import { applyRule } from './engine.js?v=20261215050408';
import { cocokGrupDanKondisi } from './lanjutan.js?v=20261215050408';
import { formatAngkaPro } from './mesin-pro.js?v=20261215050408';

/**
 * Menghitung diff karakter-per-karakter antara nama lama dan nama baru
 * menggunakan pemangkasan prefix/suffix umum + LCS ringan.
 *
 * @param {string} lama
 * @param {string} baru
 * @returns {{ lamaSegs: Array<{jenis:'sama'|'hapus', teks:string}>, baruSegs: Array<{jenis:'sama'|'tambah', teks:string}>, berubah: boolean }}
 */
export function hitungDiffNama(lama = '', baru = '') {
  const a = String(lama || '');
  const b = String(baru || '');

  if (a === b) {
    return {
      lamaSegs: a ? [{ jenis: 'sama', teks: a }] : [],
      baruSegs: b ? [{ jenis: 'sama', teks: b }] : [],
      berubah: false,
    };
  }

  // 1. Pangkas prefix & suffix yang identik supaya matriks LCS sekecil mungkin
  let start = 0;
  const minLen = Math.min(a.length, b.length);
  while (start < minLen && a[start] === b[start]) start++;

  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const pref = a.slice(0, start);
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const suff = a.slice(endA);

  const lamaSegs = [];
  const baruSegs = [];
  const push = (arr, jenis, teks) => {
    if (!teks) return;
    const last = arr[arr.length - 1];
    if (last && last.jenis === jenis) last.teks += teks;
    else arr.push({ jenis, teks });
  };

  push(lamaSegs, 'sama', pref);
  push(baruSegs, 'sama', pref);

  if (!midA && midB) {
    push(baruSegs, 'tambah', midB);
  } else if (midA && !midB) {
    push(lamaSegs, 'hapus', midA);
  } else if (midA.length * midB.length > 16000) {
    // Pengaman untuk nama ekstra panjang: fallback blok langsung
    push(lamaSegs, 'hapus', midA);
    push(baruSegs, 'tambah', midB);
  } else {
    // 2. Matriks LCS untuk bagian tengah yang berubah
    const m = midA.length;
    const n = midB.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (midA[i] === midB[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (midA[i] === midB[j]) {
        push(lamaSegs, 'sama', midA[i]);
        push(baruSegs, 'sama', midB[j]);
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        push(lamaSegs, 'hapus', midA[i]);
        i++;
      } else {
        push(baruSegs, 'tambah', midB[j]);
        j++;
      }
    }
    while (i < m) push(lamaSegs, 'hapus', midA[i++]);
    while (j < n) push(baruSegs, 'tambah', midB[j++]);
  }

  push(lamaSegs, 'sama', suff);
  push(baruSegs, 'sama', suff);

  return { lamaSegs, baruSegs, berubah: true };
}

/**
 * Mengubah hasil diff karakter menjadi HTML aman (memakai fungsi escape pemanggil).
 */
export function renderDiffHtml(lama, baru, escFn = s => String(s)) {
  const { lamaSegs, baruSegs, berubah } = hitungDiffNama(lama, baru);
  const lamaHtml = lamaSegs
    .map(s => (s.jenis === 'hapus' ? `<del class="rn-diff-del">${escFn(s.teks)}</del>` : escFn(s.teks)))
    .join('');
  const baruHtml = baruSegs
    .map(s => (s.jenis === 'tambah' ? `<ins class="rn-diff-add">${escFn(s.teks)}</ins>` : escFn(s.teks)))
    .join('');
  return { lamaHtml, baruHtml, berubah };
}

/* ── Detektor Kategori Berkas & Lencana ── */
const EXT_FOTO = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif', 'heic', 'svg', 'ico']);
const EXT_AUDIO = new Set(['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'opus', 'wma']);
const EXT_VIDEO = new Set(['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v']);
const EXT_DOK = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'rtf', 'csv', 'txt']);
const EXT_ARSIP = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'cbz', 'cbr']);
const EXT_CATATAN = new Set(['md', 'markdown', 'note', 'org']);
const EXT_KODE = new Set(['js', 'ts', 'jsx', 'tsx', 'json', 'html', 'css', 'py', 'java', 'go', 'rs', 'sh', 'xml', 'yml', 'yaml']);

export function kategoriBerkas(nama = '') {
  const m = String(nama || '').match(/\.([^.]+)$/);
  const ext = m ? m[1].toLowerCase() : '';
  const label = ext ? ext.slice(0, 4).toUpperCase() : 'FILE';

  if (EXT_FOTO.has(ext)) return { kat: 'foto', ext, label, isFoto: true };
  if (EXT_AUDIO.has(ext)) return { kat: 'audio', ext, label, isFoto: false };
  if (EXT_VIDEO.has(ext)) return { kat: 'video', ext, label, isFoto: false };
  if (EXT_CATATAN.has(ext)) return { kat: 'catatan', ext, label, isFoto: false };
  if (EXT_DOK.has(ext)) return { kat: 'dokumen', ext, label, isFoto: false };
  if (EXT_ARSIP.has(ext)) return { kat: 'arsip', ext, label, isFoto: false };
  if (EXT_KODE.has(ext)) return { kat: 'kode', ext, label, isFoto: false };
  return { kat: 'lainnya', ext, label, isFoto: false };
}

/**
 * Mengembalikan ringkasan pendek parameter satu aturan (untuk kartu accordion yang terlipat).
 */
export function ringkasAturan(rule) {
  if (!rule) return '';
  const p = rule.params || {};
  switch (rule.type) {
    case RULE_TYPES.REPLACE:
      if (!p.find) return 'Belum diisi';
      return `"${p.find}" → "${p.replaceWith || ''}"${p.isRegex ? ' (Regex)' : ''}`;
    case RULE_TYPES.INSERT: {
      if (!p.text) return 'Belum diisi';
      const pos = p.position === 'prefix' ? 'Awal' : p.position === 'suffix' ? 'Akhir' : `Pos #${p.index || 0}`;
      return `${pos}: "${p.text}"`;
    }
    case RULE_TYPES.NUMBERING: {
      const ex = formatAngkaPro(p.start ?? 1, { style: p.style || 'arabic', digits: Number(p.digits) || 2 });
      const pos = p.position === 'prefix' ? 'Awal' : p.position === 'replace' ? 'Ganti' : 'Akhir';
      const stepTag = Number(p.step) > 1 ? ` +${p.step}` : '';
      const rstTag = p.resetBy === 'folder' ? ' · /folder' : p.resetBy === 'ext' ? ' · /ext' : '';
      return `${p.prefix ?? '_'}${ex}… (${pos}${stepTag}${rstTag})`;
    }
    case RULE_TYPES.CASE:
      return `${p.format || 'lower'} · ${p.target || 'base'}`;
    case RULE_TYPES.TRIM:
      if (p.mode === 'start') return `Hapus ${p.count || 0} awal`;
      if (p.mode === 'end') return `Hapus ${p.count || 0} akhir`;
      if (p.mode === 'chars') return `Hapus "${p.chars || ''}"`;
      return 'Rapikan spasi';
    case RULE_TYPES.EXTENSION:
      if (p.mode === 'change') return `→ .${(p.newExt || '').replace(/^\./, '')}`;
      if (p.mode === 'remove') return 'Hapus ekstensi';
      return p.mode === 'upper' ? '.UPPER' : '.lower';
    case RULE_TYPES.CLEAN: {
      const f = [];
      if (p.removeWebSpam) f.push('%20');
      if (p.collapseSpaces) f.push('spasi');
      if (p.sanitizeOS) f.push('OS');
      if (p.removeBrackets) f.push('kurung');
      return f.length ? f.join(' · ') : 'Aktif';
    }
    case RULE_TYPES.NORMALIZE:
      return (p.form || 'nfc').toUpperCase();
    case RULE_TYPES.TOKEN:
      return p.pattern || '{name}_{num}';
    case RULE_TYPES.SMART_DATE: {
      const off = Number(p.offsetHours) || 0;
      const offStr = off ? ` (${off > 0 ? '+' : ''}${off}j)` : '';
      return `${p.format || 'YYYY-MM-DD'}${offStr} · ${p.source || 'auto'}`;
    }
    case RULE_TYPES.LIST_RENAME: {
      const jml = String(p.listText || '').split(/\r?\n/).filter(l => l.trim()).length;
      return jml ? `${jml} baris (${p.mode || 'replace'})` : 'Tempel daftar nama…';
    }
    case RULE_TYPES.SPLIT_REORDER:
      return `"${p.delimiter || '_'}" → ${p.template || '{2}_{1}'}`;
    case RULE_TYPES.TRANSLITERATE: {
      if (p.mode === 'lookup') {
        const n = String(p.tableText || '').split(/\r?\n/).filter(l => l.includes('=')).length;
        return `Peta ganti (${n} entri)`;
      }
      if (p.mode === 'romaji') return 'Kana → Romaji';
      if (p.mode === 'ascii') return 'ASCII Bersih';
      return `Slug (${p.separator || '-'})`;
    }
    default:
      return '';
  }
}

/**
 * Menghitung berapa berkas terpilih yang benar-benar berubah oleh tiap langkah aturan.
 * @returns {Record<string, number>}
 */
export function hitungDampakAturan(fileItems = [], rules = [], options = {}) {
  const dampak = {};
  for (const r of rules) if (r && r.id) dampak[r.id] = 0;
  if (!Array.isArray(fileItems) || !fileItems.length) return dampak;

  const { groups = {} } = options;
  const terpilih = fileItems.filter(it => it && it.selected !== false);
  const totalCount = terpilih.length;
  const resetCounters = new Map();

  terpilih.forEach((item, index) => {
    let st = { baseName: item.baseName, ext: item.ext };
    const ctx = {
      name: item.baseName + item.ext,
      ext: item.ext,
      size: item.size || 0,
      mtime: item.lastModified || 0,
    };
    for (const rule of rules) {
      if (!rule || !rule.enabled) continue;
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
      const sebelum = `${st.baseName}${st.ext}`;
      st = applyRule(st, rule, index, totalCount, {
        ruleIndex,
        lastModified: item.lastModified,
        size: item.size,
        path: item.path,
        exif: item.meta ? item.meta.exif : null,
        id3: item.meta ? item.meta.id3 : null,
        duration: item.meta ? item.meta.duration : null,
      });
      if (`${st.baseName}${st.ext}` !== sebelum) {
        dampak[rule.id] = (dampak[rule.id] || 0) + 1;
      }
    }
  });

  return dampak;
}
