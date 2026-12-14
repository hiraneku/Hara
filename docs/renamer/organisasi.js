/**
 * Mesin Auto-Organize Subfolder, Pohon Folder, & Generator Skrip Shell — Renamer V2 (Fase 3)
 *
 * 100% murni (zero-DOM), aman terhadap karakter khusus & path traversal.
 */

import { ILLEGAL_CHARS_REGEX } from './model.js?v=20261214230810';

const RESERVED_FOLDER = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
]);

/**
 * Preset pola Auto-Organize Subfolder 1-ketuk.
 */
export const PRESET_SUBFOLDER = [
  { id: 'off',    label: 'Datar (Tanpa Folder)', pattern: '' },
  { id: 'ym',     label: 'Tahun / Bulan',        pattern: '{year}/{month}' },
  { id: 'ext',    label: 'Per Ekstensi',         pattern: '{ext}' },
  { id: 'cam',    label: 'Tahun / Kamera',       pattern: '{year}/{camera}' },
  { id: 'music',  label: 'Artis / Album',        pattern: '{artist}/{album}' },
  { id: 'orient', label: 'Orientasi Foto',       pattern: '{orient}' },
];

/**
 * Membersihkan jalur subfolder agar aman untuk ZIP, Windows, macOS, Linux, & Android.
 * Membuang segmen kosong, `.`, `..`, karakter ilegal OS, dan nama terproteksi Windows.
 */
export function sanitasiJalurFolder(rawPath = '') {
  const raw = String(rawPath || '').replace(/\\/g, '/');
  if (!raw.trim()) return '';
  const segs = raw
    .split('/')
    .map(s => {
      ILLEGAL_CHARS_REGEX.lastIndex = 0;
      let clean = s.replace(ILLEGAL_CHARS_REGEX, '_').replace(/^\.+|\.+$/g, '').trim();
      if (!clean || clean === '.' || clean === '..') return '';
      if (RESERVED_FOLDER.has(clean.toLowerCase())) clean = `_${clean}`;
      return clean.slice(0, 80);
    })
    .filter(Boolean);
  return segs.join('/');
}

/**
 * Menyusun struktur pohon folder dari daftar item hasil pipeline.
 * Mengembalikan daftar grup folder terurut alfabetis alami, masing-masing berisi daftar item.
 *
 * @param {Array<Object>} items
 * @returns {Array<{ folder: string, segmen: string[], items: Array<Object>, changedCount: number, errorCount: number }>}
 */
export function bangunPohonFolder(items = []) {
  const map = new Map();
  for (const it of items) {
    if (!it) continue;
    const folder = String(it.targetFolder || '').trim();
    if (!map.has(folder)) {
      map.set(folder, {
        folder,
        segmen: folder ? folder.split('/') : [],
        items: [],
        changedCount: 0,
        errorCount: 0,
      });
    }
    const g = map.get(folder);
    g.items.push(it);
    if (it.status === 'ok') g.changedCount++;
    if (it.status === 'conflict' || it.status === 'invalid') g.errorCount++;
  }

  return [...map.values()].sort((a, b) => {
    if (!a.folder && b.folder) return -1;
    if (a.folder && !b.folder) return 1;
    return a.folder.localeCompare(b.folder, undefined, { numeric: true, sensitivity: 'base' });
  });
}

/* ── Escaping Aman untuk Generator Skrip Shell & Laporan ── */

function escSh(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

function escPs(s) {
  return `'${String(s).replace(/'/g, `''`)}'`;
}

function escBat(s) {
  return `"${String(s).replace(/"/g, '""').replace(/%/g, '%%')}"`;
}

function escCsv(s) {
  const str = String(s ?? '');
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

/**
 * Menghasilkan skrip rename siap jalan (.sh / .ps1 / .bat) atau laporan peta perubahan (.csv / .json)
 * untuk berkas aktif yang berubah nama atau pindah subfolder.
 *
 * @param {Array<Object>} items - `pipelineResult.items`
 * @param {'sh'|'ps1'|'bat'|'csv'|'json'} format
 * @returns {{ konten: string, namaBerkas: string, mime: string, jumlahAksi: number }}
 */
export function buatSkripRename(items = [], format = 'sh') {
  const aksi = (items || []).filter(
    it => it && it.status === 'ok' && (it.newName !== it.originalName || Boolean(it.targetFolder))
  );
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === 'json') {
    const payload = {
      generator: 'Hara Studio Renamer V2',
      dibuatPada: new Date().toISOString(),
      totalBerkas: (items || []).length,
      jumlahAksi: aksi.length,
      perubahan: aksi.map(it => ({
        asal: it.originalName,
        tujuan: it.fullTargetPath || it.newName,
        namaBaru: it.newName,
        folderTujuan: it.targetFolder || '',
        manual: Boolean(it.isManual),
      })),
    };
    return {
      konten: JSON.stringify(payload, null, 2),
      namaBerkas: `peta-rename-${stamp}.json`,
      mime: 'application/json;charset=utf-8',
      jumlahAksi: aksi.length,
    };
  }

  if (format === 'csv') {
    const baris = ['status,asal,tujuan,folder_tujuan'];
    for (const it of items || []) {
      if (!it) continue;
      baris.push([
        escCsv(it.status),
        escCsv(it.originalName),
        escCsv(it.fullTargetPath || it.newName),
        escCsv(it.targetFolder || ''),
      ].join(','));
    }
    return {
      konten: baris.join('\n') + '\n',
      namaBerkas: `peta-rename-${stamp}.csv`,
      mime: 'text/csv;charset=utf-8',
      jumlahAksi: aksi.length,
    };
  }

  if (format === 'ps1') {
    const dirs = [...new Set(aksi.map(it => it.targetFolder).filter(Boolean))];
    const lines = [
      '# Hara Studio Renamer V2 — Skrip PowerShell',
      '# Jalankan di dalam folder tempat berkas berada.',
      '$ErrorActionPreference = "Stop"',
      '',
    ];
    for (const d of dirs) {
      lines.push(`New-Item -ItemType Directory -Force -Path ${escPs(d)} | Out-Null`);
    }
    if (dirs.length) lines.push('');
    for (const it of aksi) {
      const dest = it.fullTargetPath || it.newName;
      lines.push(`Move-Item -LiteralPath ${escPs(it.originalName)} -Destination ${escPs(dest)}`);
    }
    lines.push('', `Write-Host "Selesai: ${aksi.length} berkas diproses."`);
    return {
      konten: lines.join('\n') + '\n',
      namaBerkas: `hara-rename-${stamp}.ps1`,
      mime: 'text/plain;charset=utf-8',
      jumlahAksi: aksi.length,
    };
  }

  if (format === 'bat') {
    const dirs = [...new Set(aksi.map(it => it.targetFolder).filter(Boolean))];
    const lines = [
      '@echo off',
      'chcp 65001 >nul',
      'REM Hara Studio Renamer V2 — Skrip Windows Batch',
      '',
    ];
    for (const d of dirs) {
      const winDir = d.replace(/\//g, '\\');
      lines.push(`if not exist ${escBat(winDir)} mkdir ${escBat(winDir)}`);
    }
    if (dirs.length) lines.push('');
    for (const it of aksi) {
      const dest = (it.fullTargetPath || it.newName).replace(/\//g, '\\');
      lines.push(`move /Y ${escBat(it.originalName)} ${escBat(dest)}`);
    }
    lines.push('', `echo Selesai: ${aksi.length} berkas diproses.`, 'pause');
    return {
      konten: lines.join('\r\n') + '\r\n',
      namaBerkas: `hara-rename-${stamp}.bat`,
      mime: 'text/plain;charset=utf-8',
      jumlahAksi: aksi.length,
    };
  }

  // Default: Bash / macOS / Linux (.sh)
  const dirs = [...new Set(aksi.map(it => it.targetFolder).filter(Boolean))];
  const lines = [
    '#!/usr/bin/env bash',
    '# Hara Studio Renamer V2 — Skrip Bash (macOS / Linux)',
    'set -euo pipefail',
    '',
  ];
  for (const d of dirs) {
    lines.push(`mkdir -p -- ${escSh(d)}`);
  }
  if (dirs.length) lines.push('');
  for (const it of aksi) {
    const dest = it.fullTargetPath || it.newName;
    lines.push(`mv -n -- ${escSh(it.originalName)} ${escSh(dest)}`);
  }
  lines.push('', `echo "Selesai: ${aksi.length} berkas diproses."`);
  return {
    konten: lines.join('\n') + '\n',
    namaBerkas: `hara-rename-${stamp}.sh`,
    mime: 'text/x-shellscript;charset=utf-8',
    jumlahAksi: aksi.length,
  };
}
