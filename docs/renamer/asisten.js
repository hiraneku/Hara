/**
 * Mesin Cerdas (Smart Assist) — Renamer V2 Fase 4
 *
 * Modul murni (zero-DOM) untuk:
 *  1. Flash Fill Inline (R4.1): menebak aturan otomatis setelah 1–2 edit manual di daftar.
 *  2. Analisis & Pembersih Duplikat Terintegrasi (R4.2): pilih kualitas tertinggi, lewati, tandai [DUP], atau keluarkan.
 *  3. Saran Resep Cerdas Otomatis (R4.3): mendeteksi jenis berkas dominan & merekomendasikan preset/folder 1-ketuk.
 */

import { DEFAULT_PRESETS, RULE_TYPES, parseFileName } from './model.js?v=20261215084955';
import { belajarDariContoh, kelompokDuplikat } from './lanjutan.js?v=20261215084955';
import { applyRule } from './engine.js?v=20261215084955';

/* ───────────────────────── R4.1 · Flash Fill Inline ───────────────────────── */

/**
 * Mengumpulkan contoh dari berkas yang diedit manual di antrean,
 * lalu menebak pola aturan terbaik untuk ditawarkan via banner inline.
 *
 * @param {Array<Object>} files - Daftar item berkas mentah/terkalkulasi
 * @returns {{ contohCount: number, kandidat: Array<{ label: string, rule: Object, previewDari: string, previewKe: string }> }}
 */
export function deteksiFlashFillInline(files = []) {
  const list = Array.isArray(files) ? files : [];
  const contoh = [];
  list.forEach((f, indeks) => {
    if (!f || !f.manualName || f.manualName === f.originalName) return;
    contoh.push({
      indeks,
      asal: f.originalName,
      hasil: f.manualName,
    });
  });

  if (contoh.length === 0) {
    return { contohCount: 0, kandidat: [] };
  }

  const { kandidat: dasar } = belajarDariContoh(contoh);
  const tambahan = [];

  // Heuristik tambahan: perubahan ekstensi saja (mis. .JPG -> .jpg atau .jpeg -> .jpg)
  const f0 = contoh[0];
  const pA = parseFileName(f0.asal);
  const pH = parseFileName(f0.hasil);
  if (pA.baseName === pH.baseName && pA.ext !== pH.ext) {
    const extTarget = pH.ext.replace(/^\./, '');
    if (extTarget && pH.ext === pA.ext.toLowerCase()) {
      const r = { id: '', type: RULE_TYPES.EXTENSION, enabled: true, params: { action: 'lower', newExt: '' } };
      if (semuaContohCocok(contoh, r)) tambahan.push({ label: 'Ekstensi huruf kecil', rule: r });
    } else if (extTarget) {
      const r = { id: '', type: RULE_TYPES.EXTENSION, enabled: true, params: { action: 'replace', newExt: extTarget } };
      if (semuaContohCocok(contoh, r)) tambahan.push({ label: `Ganti ekstensi → .${extTarget}`, rule: r });
    }
  }

  // Heuristik tambahan: Slugify Web / SEO
  const rSlug = { id: '', type: RULE_TYPES.TRANSLITERATE, enabled: true, params: { mode: 'slugify', separator: '-', lookupMap: '' } };
  if (semuaContohCocok(contoh, rSlug)) {
    tambahan.push({ label: 'Slugify Web / SEO', rule: rSlug });
  }

  // Gabung & deduplikasi berdasarkan JSON rule
  const dilihat = new Set();
  const semua = [];
  for (const k of [...dasar, ...tambahan]) {
    const kunci = JSON.stringify({ type: k.rule.type, params: k.rule.params });
    if (dilihat.has(kunci)) continue;
    dilihat.add(kunci);

    // Cari 1 berkas lain (belum diedit manual) sebagai pratinjau dampak langsung
    const targetIdx = list.findIndex(f => f && !f.manualName);
    const sampleItem = targetIdx >= 0 ? list[targetIdx] : list[0];
    const samplePos = targetIdx >= 0 ? targetIdx : 0;
    let previewDari = sampleItem ? sampleItem.originalName : f0.asal;
    let previewKe = f0.hasil;
    if (sampleItem) {
      const parsed = parseFileName(sampleItem.originalName);
      const out = applyRule({ baseName: parsed.baseName, ext: parsed.ext }, k.rule, samplePos, list.length, sampleItem.meta || {});
      previewKe = `${out.baseName}${out.ext}`;
    }

    semua.push({
      label: k.label,
      rule: k.rule,
      previewDari,
      previewKe,
    });
  }

  return {
    contohCount: contoh.length,
    kandidat: semua.slice(0, 3),
  };
}

function semuaContohCocok(contoh, rule) {
  return contoh.every(c => {
    const a = parseFileName(c.asal);
    const out = applyRule({ baseName: a.baseName, ext: a.ext }, rule, c.indeks, contoh.length, {});
    return `${out.baseName}${out.ext}` === c.hasil;
  });
}

/* ───────────────────── R4.2 · Detektor Duplikat Terintegrasi ───────────────────── */

/**
 * Skor kualitas berkas untuk memilih "terbaik" dalam 1 grup duplikat:
 * Resolusi piksel (width*height) lebih tinggi -> ukuran berkas lebih besar -> nama lebih pendek/bersih.
 */
export function skorKualitasBerkas(item) {
  if (!item) return 0;
  const w = Number(item.meta?.exif?.width || item.meta?.width || 0);
  const h = Number(item.meta?.exif?.height || item.meta?.height || 0);
  const piksel = w > 0 && h > 0 ? w * h : 0;
  const ukuran = Number(item.size || 0);
  const penaltiCopy = /\b(copy|salinan|\(\d+\))\b/i.test(item.originalName || '') ? -500 : 0;
  return piksel * 1000 + ukuran + penaltiCopy;
}

/**
 * Membangun peta grup duplikat dari daftar berkas & hash (SHA-256 / dHash) yang sudah dihitung.
 * Bila hashMap belum punya entri untuk suatu berkas, memakai fallback sidik ringan
 * (nama dasar dinormalisasi tanpa "(1)"/"copy" + ukuran identik > 0) untuk deteksi instan.
 *
 * @param {Array<Object>} files
 * @param {Map<string, { sha?: string, dhash?: string }>|Object} [hashMap]
 * @returns {{ groups: Array<Object>, byFileId: Record<string, Object>, duplicateExtraCount: number }}
 */
export function analisisDuplikatAntrean(files = [], hashMap = null) {
  const list = Array.isArray(files) ? files : [];
  const ambilHash = id => {
    if (!hashMap) return null;
    if (hashMap instanceof Map) return hashMap.get(id) || null;
    return hashMap[id] || null;
  };

  const hashItems = [];
  const fileById = new Map();
  for (const f of list) {
    if (!f) continue;
    fileById.set(f.id, f);
    const h = ambilHash(f.id);
    if (h && (h.sha || h.dhash)) {
      hashItems.push({ id: f.id, sha: h.sha || '', dhash: h.dhash || '' });
    } else {
      // Fallback instan: berkas identik berdasarkan ukuran (>0) + ekstensi + nama dasar bersih
      const p = parseFileName(f.originalName);
      const bersih = p.baseName
        .toLowerCase()
        .replace(/[\s_-]*(\(\d+\)|copy|salinan|dup)\s*$/gi, '')
        .trim();
      const pseudoSha = f.size > 0 && bersih
        ? `meta:${bersih}|${p.ext.toLowerCase()}|${f.size}`
        : '';
      hashItems.push({ id: f.id, sha: pseudoSha, dhash: '' });
    }
  }

  const rawGroups = kelompokDuplikat(hashItems, { ambangGambar: 5 });
  const byFileId = {};
  const groups = [];
  let duplicateExtraCount = 0;

  rawGroups.forEach((g, idx) => {
    const anggotaBerkas = g.anggota
      .map(id => fileById.get(id))
      .filter(Boolean)
      .sort((a, b) => skorKualitasBerkas(b) - skorKualitasBerkas(a));

    if (anggotaBerkas.length < 2) return;
    const bestId = anggotaBerkas[0].id;
    const groupId = `G${idx + 1}`;
    const isFallbackOnly = anggotaBerkas.every(f => {
      const h = ambilHash(f.id);
      return !(h && (h.sha || h.dhash));
    });
    const jenis = g.jenis === 'mirip' ? 'mirip' : (isFallbackOnly ? 'indikasi' : 'persis');

    groups.push({
      id: groupId,
      jenis,
      bestId,
      anggota: anggotaBerkas.map(f => ({
        id: f.id,
        originalName: f.originalName,
        size: f.size || 0,
        isBest: f.id === bestId,
      })),
    });

    duplicateExtraCount += anggotaBerkas.length - 1;
    anggotaBerkas.forEach((f, pos) => {
      byFileId[f.id] = {
        groupId,
        jenis,
        isBest: f.id === bestId,
        rank: pos + 1,
        total: anggotaBerkas.length,
      };
    });
  });

  return { groups, byFileId, duplicateExtraCount };
}

/**
 * Menerapkan aksi 1-ketuk pembersihan duplikat pada daftar berkas (immutably).
 * @param {Array<Object>} files
 * @param {Array<Object>} groups - Output `groups` dari `analisisDuplikatAntrean`
 * @param {'keep-best'|'tag-dup'|'remove-dup'} aksi
 * @returns {{ files: Array<Object>, affected: number }}
 */
export function terapkanAksiDuplikat(files = [], groups = [], aksi = 'keep-best') {
  const dupIds = new Set();
  for (const g of groups || []) {
    for (const a of g.anggota || []) {
      if (!a.isBest) dupIds.add(a.id);
    }
  }
  if (dupIds.size === 0) return { files: [...files], affected: 0 };

  if (aksi === 'remove-dup') {
    const sisa = files.filter(f => !dupIds.has(f.id));
    return { files: sisa, affected: files.length - sisa.length };
  }

  let affected = 0;
  const hasil = files.map(f => {
    if (!dupIds.has(f.id)) return f;
    affected++;
    if (aksi === 'keep-best') {
      return { ...f, selected: false };
    }
    if (aksi === 'tag-dup') {
      const p = parseFileName(f.manualName || f.originalName);
      const tagged = p.baseName.startsWith('[DUP] ') ? `${p.baseName}${p.ext}` : `[DUP] ${p.baseName}${p.ext}`;
      return { ...f, manualName: tagged };
    }
    return f;
  });

  return { files: hasil, affected };
}

/* ───────────────────── R4.3 · Saran Resep Cerdas Otomatis ───────────────────── */

const EXT_FOTO = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.raw', '.dng', '.cr2', '.nef']);
const EXT_AUDIO = new Set(['.mp3', '.flac', '.wav', '.m4a', '.ogg', '.aac']);
const EXT_DOK = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.md']);

/**
 * Menganalisis jenis berkas & pola nama di antrean lalu merekomendasikan maksimal 3 resep/folder cerdas.
 *
 * @param {Array<Object>} files
 * @returns {Array<{ id: string, label: string, alasan: string, presetId?: string, folderPattern?: string }>}
 */
export function sarankanResepOtomatis(files = []) {
  const list = Array.isArray(files) ? files : [];
  if (list.length === 0) return [];

  let foto = 0;
  let punyaExif = 0;
  let audio = 0;
  let punyaId3 = 0;
  let dok = 0;
  let spamWeb = 0;
  let polaKomik = 0;
  let polaTanggal = 0;

  for (const f of list) {
    const ext = (f.ext || '').toLowerCase();
    const nama = f.originalName || '';
    if (EXT_FOTO.has(ext)) foto++;
    if (f.meta?.exif?.dateTaken || f.meta?.exif?.model) punyaExif++;
    if (EXT_AUDIO.has(ext)) audio++;
    if (f.meta?.id3?.artist || f.meta?.id3?.title) punyaId3++;
    if (EXT_DOK.has(ext)) dok++;
    if (/%20|\s{2,}|\[[^\]]+\]|\(\d+\)|__/.test(nama)) spamWeb++;
    if (/(ch|chap|chapter|ep|eps|page|hal|vol)[\s._-]?\d+/i.test(nama)) polaKomik++;
    if (/(19|20)\d{2}[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])/.test(nama)) polaTanggal++;
  }

  const total = list.length;
  const saran = [];
  const tambahPreset = (presetId, label, alasan, folderPattern = '') => {
    const preset = DEFAULT_PRESETS.find(p => p.id === presetId);
    if (!preset && !folderPattern) return;
    if (saran.some(s => s.presetId === presetId && s.folderPattern === folderPattern)) return;
    saran.push({
      id: `sug-${presetId || 'folder'}-${saran.length}`,
      label: label || preset?.name || 'Resep Cerdas',
      alasan,
      presetId: preset ? preset.id : '',
      folderPattern,
    });
  };

  if (audio / total >= 0.4 || punyaId3 > 0) {
    tambahPreset('preset-audio-track', 'Format Musik (ID3)', `${audio} berkas audio terdeteksi`);
    tambahPreset('', 'Folder Artis / Album', 'Kelompokkan musik otomatis', '{artist}/{album}');
  }

  if (polaKomik >= 2) {
    tambahPreset('preset-manga-chapter', 'Seri / Komik (Halaman)', `${polaKomik} berkas berpola bab/halaman`);
  }

  if (foto / total >= 0.4 || punyaExif > 0) {
    if (polaTanggal >= 2) {
      tambahPreset('preset-smart-date-photo', 'Tanggal Cerdas Foto', `${polaTanggal} foto bertanggal di nama`);
    } else {
      tambahPreset('preset-camera-date', 'Foto Kamera & Tanggal', `${foto} foto siap dirapikan`);
    }
    tambahPreset('', 'Folder Tahun / Bulan', 'Susun arsip foto per bulan', '{year}/{month}');
  }

  if (spamWeb >= 2 || (spamWeb >= 1 && total <= 4)) {
    tambahPreset('preset-clean-web', 'Bersihkan Unduhan Web', `${spamWeb} nama berisi %20 / kurung`);
  }

  if (dok / total >= 0.4) {
    tambahPreset('preset-invoice-doc', 'Dokumen & Invoice', `${dok} dokumen terdeteksi`);
    tambahPreset('', 'Folder per Ekstensi', 'Pisahkan PDF, DOCX, TXT', '{ext_upper}');
  }

  if (saran.length === 0) {
    tambahPreset('preset-seo-slug', 'Web & SEO Slugify', 'Nama bersih huruf kecil & aman URL');
  }

  return saran.slice(0, 3);
}
