/**
 * Tampilan & Antarmuka Pengguna Modul Bulk Renamer V2 — Hara
 *
 * Desain Studio Pengolah Nama:
 * - Split Workspace 2-Kolom (Desktop/Tablet) & Sticky Live Sample + Tab Cepat (HP)
 * - Kartu berkas Character-Level Diff + Thumbnail foto + Seleksi granular + Override Manual
 * - Kartu aturan Collapsible Accordion + Drag-to-Reorder + Lencana Dampak + Toolbar Alat Cerdas
 */

import { esc } from '../core/dom.js?v=20261215134451';
import { t as tr } from '../core/i18n.js?v=20261215134451';
import {
  RULE_TYPES,
  RULE_METADATA,
  FILE_STATUS,
  formatFileSize,
} from './model.js?v=20261215134451';
import {
  renderDiffHtml,
  kategoriBerkas,
  ringkasAturan,
} from './diff-nama.js?v=20261215134451';
import {
  PRESET_SUBFOLDER,
  bangunPohonFolder,
} from './organisasi.js?v=20261215134451';

const ICO = {
  grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  io: '<path d="M12 3v12m0 0l-4-4m4 4l4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  regex: '<circle cx="6.5" cy="16.5" r="2"/><path d="M15 5v10M10.7 7.5l8.6 5M19.3 7.5l-8.6 5"/>',
  layers: '<path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  term: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  tree: '<path d="M6 3v12"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M6 9h6a3 3 0 0 0 3-3M6 15a3 3 0 0 0 3 3h6.5"/>',
};

function svg(name, cls = 'rn-ico') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[name] || ''}</svg>`;
}

export function renderRuleInputs(rule) {
  const p = rule.params || {};
  switch (rule.type) {
    case RULE_TYPES.REPLACE:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Teks / Pola yang Dicari:')}</label>
            <input type="text" class="rn-input-text" data-rn-param="find" data-rn-id="${rule.id}" value="${esc(p.find || '')}" placeholder="${tr('Misal: IMG_ atau (\\d+)')}">
          </div>
          <div class="rn-field">
            <label>${tr('Ganti Menjadi:')}</label>
            <input type="text" class="rn-input-text" data-rn-param="replaceWith" data-rn-id="${rule.id}" value="${esc(p.replaceWith || '')}" placeholder="${tr('Misal: Foto_ atau $1')}">
          </div>
          <div class="rn-field-inline rn-span-full">
            <label class="rn-chk-pill"><input type="checkbox" data-rn-param-bool="matchCase" data-rn-id="${rule.id}" ${p.matchCase ? 'checked' : ''}> <span>${tr('Peka Huruf (Aa)')}</span></label>
            <label class="rn-chk-pill"><input type="checkbox" data-rn-param-bool="isRegex" data-rn-id="${rule.id}" ${p.isRegex ? 'checked' : ''}> <span>${tr('Mode Regex ($1, $2)')}</span></label>
          </div>
        </div>
      `;

    case RULE_TYPES.INSERT:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Teks yang Disisipkan:')}</label>
            <input type="text" class="rn-input-text" data-rn-param="text" data-rn-id="${rule.id}" value="${esc(p.text || '')}" placeholder="${tr('Misal: [Draf] atau _v1')}">
          </div>
          <div class="rn-field">
            <label>${tr('Posisi Sisip:')}</label>
            <select class="rn-select-clean" data-rn-param="position" data-rn-id="${rule.id}">
              <option value="prefix" ${p.position === 'prefix' ? 'selected' : ''}>${tr('Awalan (Di Paling Depan)')}</option>
              <option value="suffix" ${p.position === 'suffix' ? 'selected' : ''}>${tr('Akhiran (Di Belakang Nama)')}</option>
              <option value="index" ${p.position === 'index' ? 'selected' : ''}>${tr('Posisi Karakter ke-N')}</option>
            </select>
          </div>
          ${p.position === 'index' ? `
            <div class="rn-field">
              <label>${tr('Posisi Indeks Huruf:')}</label>
              <input type="number" class="rn-input-text" data-rn-param="index" data-rn-id="${rule.id}" value="${p.index || 0}" min="0">
            </div>
          ` : ''}
        </div>
      `;

    case RULE_TYPES.NUMBERING:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Gaya Penomoran:')}</label>
            <select class="rn-select-clean" data-rn-param="style" data-rn-id="${rule.id}">
              <option value="arabic" ${!p.style || p.style === 'arabic' ? 'selected' : ''}>${tr('Angka (01, 02, 03…)')}</option>
              <option value="alpha-upper" ${p.style === 'alpha-upper' ? 'selected' : ''}>${tr('Huruf Besar (A, B, C…)')}</option>
              <option value="alpha-lower" ${p.style === 'alpha-lower' ? 'selected' : ''}>${tr('Huruf Kecil (a, b, c…)')}</option>
              <option value="roman-upper" ${p.style === 'roman-upper' ? 'selected' : ''}>${tr('Romawi Besar (I, II, III…)')}</option>
              <option value="roman-lower" ${p.style === 'roman-lower' ? 'selected' : ''}>${tr('Romawi Kecil (i, ii, iii…)')}</option>
            </select>
          </div>
          <div class="rn-field">
            <label>${tr('Reset Nomor:')}</label>
            <select class="rn-select-clean" data-rn-param="resetBy" data-rn-id="${rule.id}">
              <option value="none" ${!p.resetBy || p.resetBy === 'none' ? 'selected' : ''}>${tr('Lanjut terus (Global)')}</option>
              <option value="folder" ${p.resetBy === 'folder' ? 'selected' : ''}>${tr('Reset tiap Folder')}</option>
              <option value="ext" ${p.resetBy === 'ext' ? 'selected' : ''}>${tr('Reset tiap Ekstensi')}</option>
            </select>
          </div>
          <div class="rn-field">
            <label>${tr('Mulai dari Nomor:')}</label>
            <input type="number" class="rn-input-text" data-rn-param="start" data-rn-id="${rule.id}" value="${p.start ?? 1}" min="0">
          </div>
          <div class="rn-field">
            <label>${tr('Loncatan (Step):')}</label>
            <input type="number" class="rn-input-text" data-rn-param="step" data-rn-id="${rule.id}" value="${p.step ?? 1}" min="1">
          </div>
          ${!p.style || p.style === 'arabic' ? `
            <div class="rn-field">
              <label>${tr('Format Digit (Padding 0):')}</label>
              <select class="rn-select-clean" data-rn-param="digits" data-rn-id="${rule.id}">
                <option value="1" ${p.digits === 1 ? 'selected' : ''}>1 Digit (1, 2, 3…)</option>
                <option value="2" ${p.digits === 2 ? 'selected' : ''}>2 Digit (01, 02, 03…)</option>
                <option value="3" ${p.digits === 3 ? 'selected' : ''}>3 Digit (001, 002, 003…)</option>
                <option value="4" ${p.digits === 4 ? 'selected' : ''}>4 Digit (0001, 0002…)</option>
              </select>
            </div>
          ` : ''}
          <div class="rn-field">
            <label>${tr('Posisi Nomor:')}</label>
            <select class="rn-select-clean" data-rn-param="position" data-rn-id="${rule.id}">
              <option value="suffix" ${p.position === 'suffix' ? 'selected' : ''}>${tr('Di Akhir Nama')}</option>
              <option value="prefix" ${p.position === 'prefix' ? 'selected' : ''}>${tr('Di Awal Nama')}</option>
              <option value="replace" ${p.position === 'replace' ? 'selected' : ''}>${tr('Ganti Seluruh Nama')}</option>
            </select>
          </div>
          <div class="rn-field">
            <label>${tr('Pemisah / Awalan:')}</label>
            <input type="text" class="rn-input-text" data-rn-param="prefix" data-rn-id="${rule.id}" value="${esc(p.prefix !== undefined ? p.prefix : '_')}" placeholder="Misal: _ atau -">
          </div>
        </div>
      `;

    case RULE_TYPES.CASE:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Ubah Format Huruf:')}</label>
            <select class="rn-select-clean" data-rn-param="format" data-rn-id="${rule.id}">
              <option value="lower" ${p.format === 'lower' ? 'selected' : ''}>huruf kecil (lowercase)</option>
              <option value="upper" ${p.format === 'upper' ? 'selected' : ''}>HURUF BESAR (UPPERCASE)</option>
              <option value="title" ${p.format === 'title' ? 'selected' : ''}>Huruf Depan Besar (Title Case)</option>
              <option value="sentence" ${p.format === 'sentence' ? 'selected' : ''}>Kalimat Awal Besar (Sentence case)</option>
              <option value="kebab" ${p.format === 'kebab' ? 'selected' : ''}>kebab-case (pemisah strip -)</option>
              <option value="snake" ${p.format === 'snake' ? 'selected' : ''}>snake_case (pemisah garis bawah _)</option>
              <option value="camel" ${p.format === 'camel' ? 'selected' : ''}>camelCase</option>
            </select>
          </div>
          <div class="rn-field">
            <label>${tr('Bagian yang Diubah:')}</label>
            <select class="rn-select-clean" data-rn-param="target" data-rn-id="${rule.id}">
              <option value="base" ${p.target === 'base' ? 'selected' : ''}>${tr('Nama Saja (Ekstensi Tetap)')}</option>
              <option value="ext" ${p.target === 'ext' ? 'selected' : ''}>${tr('Ekstensi Saja')}</option>
              <option value="all" ${p.target === 'all' ? 'selected' : ''}>${tr('Semua (Nama & Ekstensi)')}</option>
            </select>
          </div>
        </div>
      `;

    case RULE_TYPES.TRIM:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Mode Pangkas:')}</label>
            <select class="rn-select-clean" data-rn-param="mode" data-rn-id="${rule.id}">
              <option value="spaces" ${p.mode === 'spaces' ? 'selected' : ''}>${tr('Rapikan Spasi Ganda & Ujung')}</option>
              <option value="start" ${p.mode === 'start' ? 'selected' : ''}>${tr('Hapus N Karakter Awal')}</option>
              <option value="end" ${p.mode === 'end' ? 'selected' : ''}>${tr('Hapus N Karakter Akhir')}</option>
              <option value="chars" ${p.mode === 'chars' ? 'selected' : ''}>${tr('Hapus Karakter Khusus Tertentu')}</option>
            </select>
          </div>
          ${p.mode === 'start' || p.mode === 'end' ? `
            <div class="rn-field">
              <label>${tr('Jumlah Karakter:')}</label>
              <input type="number" class="rn-input-text" data-rn-param="count" data-rn-id="${rule.id}" value="${p.count || 0}" min="1">
            </div>
          ` : ''}
          ${p.mode === 'chars' ? `
            <div class="rn-field">
              <label>${tr('Karakter yang Dihapus:')}</label>
              <input type="text" class="rn-input-text" data-rn-param="chars" data-rn-id="${rule.id}" value="${esc(p.chars || '')}" placeholder="Misal: -_">
            </div>
          ` : ''}
        </div>
      `;

    case RULE_TYPES.EXTENSION:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Aksi Ekstensi:')}</label>
            <select class="rn-select-clean" data-rn-param="mode" data-rn-id="${rule.id}">
              <option value="lower" ${p.mode === 'lower' ? 'selected' : ''}>${tr('Seragamkan Huruf Kecil (.jpg)')}</option>
              <option value="upper" ${p.mode === 'upper' ? 'selected' : ''}>${tr('Seragamkan Huruf Besar (.JPG)')}</option>
              <option value="change" ${p.mode === 'change' ? 'selected' : ''}>${tr('Ganti Ekstensi Baru')}</option>
              <option value="remove" ${p.mode === 'remove' ? 'selected' : ''}>${tr('Hapus Ekstensi')}</option>
            </select>
          </div>
          ${p.mode === 'change' ? `
            <div class="rn-field">
              <label>${tr('Ekstensi Baru (tanpa titik):')}</label>
              <input type="text" class="rn-input-text" data-rn-param="newExt" data-rn-id="${rule.id}" value="${esc(p.newExt || '')}" placeholder="png">
            </div>
          ` : ''}
        </div>
      `;

    case RULE_TYPES.CLEAN:
      return `
        <div class="rn-chk-grid">
          <label class="rn-chk-pill"><input type="checkbox" data-rn-param-bool="removeWebSpam" data-rn-id="${rule.id}" ${p.removeWebSpam ? 'checked' : ''}> <span>${tr('Bersihkan %20 & kode URL')}</span></label>
          <label class="rn-chk-pill"><input type="checkbox" data-rn-param-bool="collapseSpaces" data-rn-id="${rule.id}" ${p.collapseSpaces ? 'checked' : ''}> <span>${tr('Rapikan spasi / strip')}</span></label>
          <label class="rn-chk-pill"><input type="checkbox" data-rn-param-bool="sanitizeOS" data-rn-id="${rule.id}" ${p.sanitizeOS ? 'checked' : ''}> <span>${tr('Sanitasi karakter OS')}</span></label>
          <label class="rn-chk-pill"><input type="checkbox" data-rn-param-bool="removeBrackets" data-rn-id="${rule.id}" ${p.removeBrackets ? 'checked' : ''}> <span>${tr('Hapus kurung [ ] ( )')}</span></label>
        </div>
      `;

    case RULE_TYPES.NORMALIZE:
      return `
        <div class="rn-form-grid">
          <div class="rn-field rn-span-full">
            <label>${tr('Bentuk normalisasi:')}</label>
            <select class="rn-select-clean" data-rn-param="form" data-rn-id="${rule.id}">
              <option value="nfc" ${p.form === 'nfc' || !p.form ? 'selected' : ''}>${tr('NFC (gabungkan karakter, standar umum)')}</option>
              <option value="nfkc" ${p.form === 'nfkc' ? 'selected' : ''}>${tr('NFKC (ubah lebar penuh/ligatur ke bentuk biasa)')}</option>
              <option value="strip" ${p.form === 'strip' ? 'selected' : ''}>${tr('Hapus diakritik (é → e, ñ → n)')}</option>
            </select>
          </div>
        </div>
      `;

    case RULE_TYPES.TOKEN:
      return `
        <div class="rn-form-grid">
          <div class="rn-field rn-span-full">
            <label>${tr('Pola Format Berkas:')}</label>
            <input type="text" class="rn-input-text rn-mono-in" data-rn-param="pattern" data-rn-id="${rule.id}" value="${esc(p.pattern || '{name}_{num}')}" placeholder="{date}_{name}_{num}">
          </div>
          <div class="rn-tokens-bar rn-span-full">
            <span class="rn-tokens-lbl">${tr('Sisipkan token:')}</span>
            ${['{name}', '{num}', '{date}', '{time}', '{camera}', '{orient}', '{megapixel}', '{res}', '{artist}', '{title}', '{album}', '{track}', '{duration}', '{genre}', '{iso}', '{aperture}', '{shutter}', '{focal}', '{size}', '{ext}', '{folder1}', '{folder2}', '{sha6}', '{rand4}']
              .map(tk => `<button type="button" class="rn-token-chip" data-rn-insert-token="${tk}" data-rn-target-rule="${rule.id}">${tk}</button>`)
              .join('')}
          </div>
        </div>
      `;

    case RULE_TYPES.SMART_DATE:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Sumber Tanggal:')}</label>
            <select class="rn-select-clean" data-rn-param="source" data-rn-id="${rule.id}">
              <option value="auto" ${!p.source || p.source === 'auto' ? 'selected' : ''}>${tr('Otomatis (Nama → EXIF → Berkas)')}</option>
              <option value="filename" ${p.source === 'filename' ? 'selected' : ''}>${tr('Deteksi dari Nama Berkas')}</option>
              <option value="exif" ${p.source === 'exif' ? 'selected' : ''}>${tr('EXIF Kamera Saja')}</option>
              <option value="mtime" ${p.source === 'mtime' ? 'selected' : ''}>${tr('Tanggal Modifikasi Berkas')}</option>
            </select>
          </div>
          <div class="rn-field">
            <label>${tr('Posisi Hasil:')}</label>
            <select class="rn-select-clean" data-rn-param="position" data-rn-id="${rule.id}">
              <option value="replace-detected" ${!p.position || p.position === 'replace-detected' ? 'selected' : ''}>${tr('Ganti Tanggal Lama di Nama')}</option>
              <option value="prefix" ${p.position === 'prefix' ? 'selected' : ''}>${tr('Taruh di Awal Nama')}</option>
              <option value="suffix" ${p.position === 'suffix' ? 'selected' : ''}>${tr('Taruh di Akhir Nama')}</option>
              <option value="replace" ${p.position === 'replace' ? 'selected' : ''}>${tr('Ganti Seluruh Nama')}</option>
            </select>
          </div>
          <div class="rn-field">
            <label>${tr('Format Tanggal:')}</label>
            <input type="text" class="rn-input-text rn-mono-in" data-rn-param="format" data-rn-id="${rule.id}" value="${esc(p.format || 'YYYY-MM-DD')}" placeholder="YYYY-MM-DD">
          </div>
          <div class="rn-field">
            <label>${tr('Geser Jam / Zona Waktu (jam):')}</label>
            <input type="number" class="rn-input-text" data-rn-param="offsetHours" data-rn-id="${rule.id}" value="${p.offsetHours ?? 0}" min="-24" max="24" step="1">
          </div>
          <div class="rn-tokens-bar rn-span-full">
            <span class="rn-tokens-lbl">${tr('Preset format:')}</span>
            ${['YYYY-MM-DD', 'YYYY-MM-DD_HH-mm', 'DD-MM-YYYY', 'DD MMM YYYY', 'YYYYMMDD']
              .map(fmt => `<button type="button" class="rn-token-chip" data-rn-set-fmt="${fmt}" data-rn-target-rule="${rule.id}">${fmt}</button>`)
              .join('')}
          </div>
        </div>
      `;

    case RULE_TYPES.LIST_RENAME:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Mode Daftar Nama:')}</label>
            <select class="rn-select-clean" data-rn-param="mode" data-rn-id="${rule.id}">
              <option value="replace" ${!p.mode || p.mode === 'replace' ? 'selected' : ''}>${tr('Ganti Nama (Urut per Baris)')}</option>
              <option value="prefix" ${p.mode === 'prefix' ? 'selected' : ''}>${tr('Jadikan Awalan (per Baris)')}</option>
              <option value="suffix" ${p.mode === 'suffix' ? 'selected' : ''}>${tr('Jadikan Akhiran (per Baris)')}</option>
              <option value="csv-map" ${p.mode === 'csv-map' ? 'selected' : ''}>${tr('Peta CSV (nama_lama,nama_baru)')}</option>
            </select>
          </div>
          <div class="rn-field">
            <label>${tr('Muat dari Berkas:')}</label>
            <button type="button" class="btn btn-sec rn-btn-sm" data-rn-act="import-list-file" data-rn-id="${rule.id}">${tr('Pilih .TXT / .CSV')}</button>
          </div>
          <div class="rn-field rn-span-full">
            <label>${p.mode === 'csv-map' ? tr('Daftar Peta (1 baris = lama,baru):') : tr('Tempel Daftar Nama (1 baris = 1 berkas):')}</label>
            <textarea class="rn-textarea" rows="4" data-rn-param="listText" data-rn-id="${rule.id}" placeholder="${esc(p.mode === 'csv-map' ? 'IMG_001.jpg,Pantai_Kuta.jpg\nIMG_002.jpg,Sunset_Bali.jpg' : 'Episode 01 - Awal Petualangan\nEpisode 02 - Kota Hujan')}">${esc(p.listText || '')}</textarea>
          </div>
        </div>
      `;

    case RULE_TYPES.SPLIT_REORDER:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Pemisah (Delimiter):')}</label>
            <input type="text" class="rn-input-text rn-mono-in" data-rn-param="delimiter" data-rn-id="${rule.id}" value="${esc(p.delimiter ?? '_')}" placeholder="_ atau -">
          </div>
          <div class="rn-field">
            <label>${tr('Susunan Fragmen Baru:')}</label>
            <input type="text" class="rn-input-text rn-mono-in" data-rn-param="template" data-rn-id="${rule.id}" value="${esc(p.template || '{2}_{1}')}" placeholder="{2} - {1} - {-1}">
          </div>
          <div class="rn-tokens-bar rn-span-full">
            <span class="rn-tokens-lbl">${tr('Sisip fragmen:')}</span>
            ${['{1}', '{2}', '{3}', '{4}', '{-1}', '{-2}']
              .map(fg => `<button type="button" class="rn-token-chip" data-rn-insert-frag="${fg}" data-rn-target-rule="${rule.id}">${fg}</button>`)
              .join('')}
          </div>
        </div>
      `;

    case RULE_TYPES.TRANSLITERATE:
      return `
        <div class="rn-form-grid">
          <div class="rn-field">
            <label>${tr('Mode Transformasi:')}</label>
            <select class="rn-select-clean" data-rn-param="mode" data-rn-id="${rule.id}">
              <option value="slug" ${!p.mode || p.mode === 'slug' ? 'selected' : ''}>${tr('Slugify Web / SEO (aman URL)')}</option>
              <option value="ascii" ${p.mode === 'ascii' ? 'selected' : ''}>${tr('ASCII Bersih (hapus aksen & Kana)')}</option>
              <option value="romaji" ${p.mode === 'romaji' ? 'selected' : ''}>${tr('Transliterasi Kana → Romaji')}</option>
              <option value="lookup" ${p.mode === 'lookup' ? 'selected' : ''}>${tr('Peta Ganti Massal (Lookup Table)')}</option>
            </select>
          </div>
          ${!p.mode || p.mode === 'slug' ? `
            <div class="rn-field">
              <label>${tr('Pemisah Slug:')}</label>
              <select class="rn-select-clean" data-rn-param="separator" data-rn-id="${rule.id}">
                <option value="-" ${!p.separator || p.separator === '-' ? 'selected' : ''}>${tr('Strip (-)')}</option>
                <option value="_" ${p.separator === '_' ? 'selected' : ''}>${tr('Garis Bawah (_)')}</option>
              </select>
            </div>
          ` : ''}
          ${p.mode === 'lookup' ? `
            <div class="rn-field rn-span-full">
              <label>${tr('Peta Ganti (1 baris: cari = ganti):')}</label>
              <textarea class="rn-textarea" rows="4" data-rn-param="tableText" data-rn-id="${rule.id}" placeholder="JKT = Jakarta&#10;BDG = Bandung&#10;IMG = Foto">${esc(p.tableText || '')}</textarea>
            </div>
          ` : ''}
        </div>
      `;

    default:
      return '';
  }
}

/**
 * Filter dan saring daftar item preview (mendukung filter status, ekstensi, & pencarian).
 */
export function filterAndSearchItems(items, filter, searchQuery, extFilter = 'all') {
  let displayItems = items || [];
  if (filter === 'changed') {
    displayItems = displayItems.filter(x => x.status === FILE_STATUS.OK);
  } else if (filter === 'conflict') {
    displayItems = displayItems.filter(x => x.status === FILE_STATUS.CONFLICT || x.status === FILE_STATUS.INVALID);
  } else if (filter === 'skipped') {
    displayItems = displayItems.filter(x => x.status === FILE_STATUS.SKIPPED);
  }

  if (extFilter && extFilter !== 'all') {
    const target = extFilter.toLowerCase();
    displayItems = displayItems.filter(x => (x.ext || '').replace(/^\./, '').toLowerCase() === target);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    displayItems = displayItems.filter(
      x => x.originalName.toLowerCase().includes(q) || x.newName.toLowerCase().includes(q)
    );
  }
  return displayItems;
}

/**
 * Sticky Live Sample Banner: menampilkan pratinjau diff nyata 1 berkas tepat di atas layar
 * sehingga pengguna HP maupun desktop langsung melihat dampak setiap ketikan.
 */
export function renderLiveSampleBanner(pipelineResult) {
  const items = pipelineResult?.items || [];
  if (items.length === 0) return '';

  const contoh =
    items.find(x => x.status === FILE_STATUS.CONFLICT || x.status === FILE_STATUS.INVALID) ||
    items.find(x => x.status === FILE_STATUS.OK) ||
    items.find(x => x.status !== FILE_STATUS.SKIPPED) ||
    items[0];

  const { lamaHtml, baruHtml } = renderDiffHtml(contoh.originalName, contoh.newName, esc);
  const { changedCount = 0, conflictCount = 0, invalidCount = 0, selectedCount = items.length } = pipelineResult;
  const errCount = conflictCount + invalidCount;
  const folderTag = contoh.targetFolder ? `<span class="rn-folder-pill">${svg('folder')}${esc(contoh.targetFolder)}/</span>` : '';

  return `
    <div class="rn-sample-bar ${errCount > 0 ? 'has-err' : ''}" id="rn-sample-bar">
      <div class="rn-sample-tag">
        <span class="rn-sample-dot"></span>
        <span>${tr('Contoh Live')}</span>
        <span class="rn-sample-stat">${changedCount}/${selectedCount} ${tr('berubah')}${errCount > 0 ? ` · <b>${errCount} ${tr('masalah')}</b>` : ''}</span>
      </div>
      <div class="rn-sample-diff">
        <span class="rn-sample-old">${lamaHtml}</span>
        <span class="rn-sample-arr" aria-hidden="true">→</span>
        ${folderTag}<span class="rn-sample-new">${baruHtml}</span>
      </div>
    </div>
  `;
}

/**
 * Panel Inspeksi Konflik Berdampingan + tombol penyelesaian 1-ketuk (R3.2).
 */
export function renderConflictPanel(pipelineResult) {
  const groups = pipelineResult?.conflictGroups || [];
  if (!groups.length) return '';

  return `
    <div class="rn-conflict-panel" id="rn-conflict-panel">
      <div class="rn-conflict-head">
        <strong>${tr('Tabrakan Nama Terdeteksi ({n} grup)', { n: groups.length })}</strong>
        <div class="rn-conflict-fixes">
          <button type="button" class="rn-fix-btn" data-rn-fix-conflict="auto-number-parens">${tr('Auto (1), (2)')}</button>
          <button type="button" class="rn-fix-btn" data-rn-fix-conflict="auto-pad-3">${tr('Padding _001')}</button>
          <button type="button" class="rn-fix-btn" data-rn-fix-conflict="auto-date-suffix">${tr('+ Tanggal')}</button>
          <button type="button" class="rn-fix-btn" data-rn-fix-conflict="skip-conflict">${tr('Lewati Bentrok')}</button>
        </div>
      </div>
      <div class="rn-conflict-list">
        ${groups.slice(0, 4).map(g => `
          <div class="rn-conflict-row">
            <span class="rn-conflict-target">${esc(g.target)}</span>
            <span class="rn-conflict-src">${g.items.map(x => esc(x.originalName)).join(' · ')}</span>
          </div>
        `).join('')}
        ${groups.length > 4 ? `<div class="rn-conflict-more">+${groups.length - 4} ${tr('grup konflik lainnya')}</div>` : ''}
      </div>
    </div>
  `;
}

/**
 * Pratinjau Pohon Folder (Folder Tree Preview — R3.1).
 */
export function renderFolderTreeContent(displayItems, filesCount) {
  if (displayItems.length === 0) {
    return `
      <div class="rn-empty-preview">
        <div class="rn-empty-ico">${svg('folder')}</div>
        <p>${filesCount === 0 ? tr('Belum ada berkas untuk dipratinjau') : tr('Tidak ada berkas yang sesuai filter')}</p>
      </div>
    `;
  }

  const groups = bangunPohonFolder(displayItems);
  return `
    <div class="rn-tree-wrap">
      ${groups.map(g => `
        <div class="rn-tree-group">
          <div class="rn-tree-head">
            ${svg('folder')}
            <span class="rn-tree-path">${g.folder ? esc(g.folder + '/') : esc(tr('(Folder Utama / Root)'))}</span>
            <span class="rn-tree-cnt">${g.items.length} ${tr('berkas')}</span>
            ${g.errorCount > 0 ? `<span class="rn-pill rn-pill-conflict">${g.errorCount} ${tr('masalah')}</span>` : ''}
          </div>
          <div class="rn-tree-items">
            ${g.items.slice(0, 80).map(item => {
              const { baruHtml } = renderDiffHtml(item.originalName, item.newName, esc);
              const isErr = item.status === FILE_STATUS.CONFLICT || item.status === FILE_STATUS.INVALID;
              const isSkip = item.status === FILE_STATUS.SKIPPED;
              return `
                <div class="rn-tree-file ${isErr ? 'is-err' : ''} ${isSkip ? 'is-skipped' : ''}">
                  <span class="rn-tree-branch" aria-hidden="true">├─</span>
                  <span class="rn-tree-new">${baruHtml}</span>
                  ${item.newName !== item.originalName ? `<span class="rn-tree-old">${esc(item.originalName)}</span>` : ''}
                </div>
              `;
            }).join('')}
            ${g.items.length > 80 ? `<div class="rn-tree-more">+${g.items.length - 80} ${tr('berkas lainnya di folder ini')}</div>` : ''}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

/**
 * Chip filter ekstensi dinamis berdasarkan berkas yang sedang dimuat.
 */
export function renderExtChips(files = [], extFilter = 'all') {
  const counts = new Map();
  for (const f of files) {
    const e = (f.ext || '').replace(/^\./, '').toLowerCase();
    if (!e) continue;
    counts.set(e, (counts.get(e) || 0) + 1);
  }
  if (counts.size <= 1) return '';

  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  return `
    <div class="rn-ext-bar" role="group" aria-label="${esc(tr('Filter Ekstensi'))}">
      <button type="button" class="rn-ext-chip ${extFilter === 'all' ? 'active' : ''}" data-rn-ext="all">${tr('Semua Ekstensi')}</button>
      ${entries.map(([ext, cnt]) => `
        <button type="button" class="rn-ext-chip ${extFilter === ext ? 'active' : ''}" data-rn-ext="${esc(ext)}">.${esc(ext)} <span>${cnt}</span></button>
      `).join('')}
    </div>
  `;
}

/**
 * Render tombol tab filter status
 */
export function renderFilterTabsContent(state, pipelineResult) {
  const { filter = 'all' } = state;
  const { total = 0, changedCount = 0, conflictCount = 0, invalidCount = 0, skippedCount = 0 } = pipelineResult;
  const masalah = conflictCount + invalidCount;
  return `
    <button type="button" class="rn-filter-btn ${filter === 'all' ? 'active' : ''}" data-rn-filter="all">${tr('Semua')} <span>${total}</span></button>
    <button type="button" class="rn-filter-btn ${filter === 'changed' ? 'active' : ''}" data-rn-filter="changed">${tr('Berubah')} <span>${changedCount}</span></button>
    ${masalah > 0 || filter === 'conflict' ? `
      <button type="button" class="rn-filter-btn rn-filter-err ${filter === 'conflict' ? 'active' : ''}" data-rn-filter="conflict">${tr('Konflik')} <span>${masalah}</span></button>
    ` : ''}
    ${skippedCount > 0 || filter === 'skipped' ? `
      <button type="button" class="rn-filter-btn ${filter === 'skipped' ? 'active' : ''}" data-rn-filter="skipped">${tr('Dilewati')} <span>${skippedCount}</span></button>
    ` : ''}
  `;
}

/**
 * Fase 4 (R4.3): Bar Saran Resep Cerdas otomatis berdasarkan jenis berkas yang dimuat.
 */
export function renderSmartSuggestionsBar(suggestions = []) {
  if (!Array.isArray(suggestions) || suggestions.length === 0) return '';
  return `
    <div class="rn-suggest-bar" role="region" aria-label="${esc(tr('Saran Resep Cerdas'))}">
      <span class="rn-suggest-lbl">${svg('spark')}<span>${tr('Saran Cerdas:')}</span></span>
      <div class="rn-suggest-chips">
        ${suggestions.map((s, idx) => `
          <button type="button" class="rn-suggest-chip" data-rn-apply-sug="${idx}" title="${esc(s.alasan)}">
            <b>${esc(tr(s.label))}</b>
            <span>${esc(s.alasan)}</span>
          </button>
        `).join('')}
      </div>
      <button type="button" class="rn-btn-micro" data-rn-act="dismiss-sug" title="${esc(tr('Tutup saran'))}">${svg('x')}</button>
    </div>
  `;
}

/**
 * Fase 4 (R4.1): Banner Flash Fill Inline langsung di atas pratinjau setelah 1–2 edit manual.
 */
export function renderFlashFillBanner(flashFill = null) {
  if (!flashFill || !Array.isArray(flashFill.kandidat) || flashFill.kandidat.length === 0) return '';
  const utama = flashFill.kandidat[0];
  return `
    <div class="rn-ff-banner" role="region" aria-label="${esc(tr('Saran Flash Fill Otomatis'))}">
      <div class="rn-ff-head">
        <span class="rn-ff-title">${svg('spark')}<b>${tr('Flash Fill Terdeteksi')}</b> · <span>${tr('dari {n} contoh edit manual', { n: flashFill.contohCount })}</span></span>
        <button type="button" class="rn-btn-micro" data-rn-act="dismiss-ff" title="${esc(tr('Abaikan'))}">${svg('x')}</button>
      </div>
      <div class="rn-ff-body">
        <div class="rn-ff-preview">
          <span class="rn-ff-rule">${esc(utama.label)}</span>
          <span class="rn-ff-ex"><code>${esc(utama.previewDari)}</code> → <b>${esc(utama.previewKe)}</b></span>
        </div>
        <div class="rn-ff-acts">
          ${flashFill.kandidat.map((k, idx) => `
            <button type="button" class="rn-ff-apply ${idx === 0 ? 'pri' : ''}" data-rn-apply-ff="${idx}">
              ${idx === 0 ? tr('Terapkan ke Semua') : esc(k.label)}
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

/**
 * Fase 4 (R4.2): Banner Detektor Duplikat Visual & Pembersih Antrean 1-Ketuk.
 */
export function renderDuplicateBanner(dupInfo = null, isScanning = false) {
  if (isScanning) {
    return `
      <div class="rn-dup-banner">
        <div class="rn-dup-head">${svg('copy')}<span>${tr('Memindai duplikat SHA-256 & kemiripan foto…')}</span></div>
      </div>
    `;
  }
  if (!dupInfo || !Array.isArray(dupInfo.groups) || dupInfo.groups.length === 0) return '';
  return `
    <div class="rn-dup-banner" role="region" aria-label="${esc(tr('Detektor Duplikat Antrean'))}">
      <div class="rn-dup-head">
        <span>${svg('copy')}<b>${tr('{n} grup duplikat ({m} berkas ekstra)', { n: dupInfo.groups.length, m: dupInfo.duplicateExtraCount })}</b></span>
        <div class="rn-dup-acts">
          <button type="button" class="rn-fix-btn" data-rn-dup-act="keep-best" title="${esc(tr('Simpan kualitas tertinggi dan lewati salinan duplikat'))}">${tr('Simpan Terbaik')}</button>
          <button type="button" class="rn-fix-btn" data-rn-dup-act="tag-dup" title="${esc(tr('Beri awalan [DUP] pada salinan duplikat'))}">${tr('Tandai [DUP]')}</button>
          <button type="button" class="rn-fix-btn rn-danger" data-rn-dup-act="remove-dup" title="${esc(tr('Keluarkan salinan duplikat dari antrean'))}">${tr('Keluarkan')}</button>
          <button type="button" class="rn-fix-btn" data-rn-act="scan-dup-deep" title="${esc(tr('Pindai konten SHA-256 & kemiripan visual foto (dHash)'))}">${tr('Pindai Visual')}</button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render daftar kartu berkas bergaya Diff (menggantikan tabel 5 kolom sempit).
 */
export function renderTableContainerContent(displayItems, filesCount, opts = {}) {
  const { editingId = null, thumbMap = null, previewMode = 'list', visibleLimit = 120, dupByFileId = null } = opts;

  if (previewMode === 'tree') {
    return renderFolderTreeContent(displayItems, filesCount);
  }

  if (displayItems.length === 0) {
    return `
      <div class="rn-empty-preview">
        <div class="rn-empty-ico">${svg('layers')}</div>
        <p>${filesCount === 0 ? tr('Belum ada berkas untuk dipratinjau') : tr('Tidak ada berkas yang sesuai filter')}</p>
      </div>
    `;
  }

  const limit = Math.max(20, Number(visibleLimit) || 120);
  const shown = displayItems.slice(0, limit);
  const sisa = displayItems.length - shown.length;

  return `
    <div class="rn-file-list">
      ${shown.map((item, rowIdx) => {
        const isSkipped = item.status === FILE_STATUS.SKIPPED;
        const isChanged = item.status === FILE_STATUS.OK;
        const isConflict = item.status === FILE_STATUS.CONFLICT;
        const isInvalid = item.status === FILE_STATUS.INVALID;
        const isEditing = editingId === item.id;

        const info = kategoriBerkas(item.originalName);
        const thumbUrl = thumbMap ? thumbMap.get(item.id) : null;
        const { lamaHtml, baruHtml } = isSkipped
          ? { lamaHtml: esc(item.originalName), baruHtml: esc(item.originalName) }
          : renderDiffHtml(item.originalName, item.newName, esc);

        let badgeClass = 'rn-pill-same';
        let badgeText = tr('Sama');
        if (isSkipped) { badgeClass = 'rn-pill-skip'; badgeText = tr('Lewati'); }
        else if (isChanged) { badgeClass = 'rn-pill-ok'; badgeText = tr('Siap'); }
        else if (isConflict) { badgeClass = 'rn-pill-conflict'; badgeText = tr('Konflik'); }
        else if (isInvalid) { badgeClass = 'rn-pill-invalid'; badgeText = tr('Invalid'); }

        const metaChips = [];
        if (item.size > 0) metaChips.push(formatFileSize(item.size));
        if (item.meta?.exif?.model) metaChips.push(item.meta.exif.model);
        if (item.meta?.id3?.artist) metaChips.push(item.meta.id3.artist);
        const dupTag = dupByFileId ? dupByFileId[item.id] : null;

        return `
          <div class="rn-file-card ${isSkipped ? 'is-skipped' : ''} ${isConflict || isInvalid ? 'is-err' : ''} ${isChanged ? 'is-ok' : ''}"
               draggable="true" data-rn-frow="${esc(item.id)}">
            <div class="rn-file-left">
              <span class="rn-drag-handle" title="${esc(tr('Seret untuk ubah urutan'))}">${svg('grip')}</span>
              <input type="checkbox" class="rn-file-chk" data-rn-act="toggle-file" data-rn-id="${esc(item.id)}" ${!isSkipped ? 'checked' : ''} aria-label="${esc(tr('Pilih berkas'))}">
              <div class="rn-thumb rn-kat-${info.kat}">
                ${thumbUrl
                  ? `<img src="${esc(thumbUrl)}" alt="" loading="lazy">`
                  : `<span>${esc(info.label)}</span>`}
              </div>
            </div>

            <div class="rn-file-mid">
              <div class="rn-name-old">${lamaHtml}</div>
              ${isEditing ? `
                <div class="rn-manual-row">
                  <input type="text" class="rn-input-text rn-manual-in" data-rn-manual-in="${esc(item.id)}" value="${esc(item.manualName || item.newName)}" aria-label="${esc(tr('Edit nama manual'))}">
                  <button type="button" class="rn-btn-mini pri" data-rn-act="save-manual" data-rn-id="${esc(item.id)}" title="${esc(tr('Simpan'))}">${svg('check')}</button>
                  <button type="button" class="rn-btn-mini" data-rn-act="cancel-manual" title="${esc(tr('Batal'))}">${svg('x')}</button>
                </div>
              ` : `
                <div class="rn-name-new-row">
                  <span class="rn-arr-mini" aria-hidden="true">↳</span>
                  ${item.targetFolder ? `<span class="rn-folder-pill">${svg('folder')}${esc(item.targetFolder)}/</span>` : ''}
                  <div class="rn-name-target ${isChanged ? 'is-changed' : ''}">${baruHtml}</div>
                  ${item.isManual ? `<span class="rn-manual-tag">${tr('Manual')}</span>` : ''}
                  ${dupTag ? `<span class="rn-dup-pill ${dupTag.isBest ? 'best' : 'extra'}" title="${esc(dupTag.isBest ? tr('Kualitas terbaik di grup duplikat') : tr('Salinan duplikat'))}">${dupTag.isBest ? `★ ${dupTag.groupId}` : `DUP ${dupTag.groupId}`}</span>` : ''}
                </div>
              `}
              ${item.errorMsg ? `<div class="rn-file-err">${esc(item.errorMsg)}</div>` : ''}
              ${item.pathWarning ? `<div class="rn-file-warn">${esc(item.pathWarning)}</div>` : ''}
              ${metaChips.length ? `
                <div class="rn-file-meta">
                  ${metaChips.map(m => `<span>${esc(m)}</span>`).join('')}
                </div>
              ` : ''}
            </div>

            <div class="rn-file-right">
              <span class="rn-pill ${badgeClass}">${badgeText}</span>
              <div class="rn-file-tools">
                ${item.isManual ? `
                  <button type="button" class="rn-btn-micro" data-rn-act="clear-manual" data-rn-id="${esc(item.id)}" title="${esc(tr('Kembalikan ke nama otomatis'))}">${svg('reset')}</button>
                ` : ''}
                <button type="button" class="rn-btn-micro" data-rn-act="edit-manual" data-rn-id="${esc(item.id)}" title="${esc(tr('Edit nama berkas ini secara manual'))}">${svg('pen')}</button>
                <button type="button" class="rn-btn-micro" data-rn-act="file-up" data-rn-id="${esc(item.id)}" ${rowIdx === 0 ? 'disabled' : ''} title="${esc(tr('Pindah ke atas'))}">▲</button>
                <button type="button" class="rn-btn-micro" data-rn-act="file-down" data-rn-id="${esc(item.id)}" ${rowIdx === displayItems.length - 1 ? 'disabled' : ''} title="${esc(tr('Pindah ke bawah'))}">▼</button>
                <button type="button" class="rn-btn-micro rn-danger" data-rn-act="remove-file" data-rn-id="${esc(item.id)}" title="${esc(tr('Keluarkan dari antrean'))}">${svg('x')}</button>
              </div>
            </div>
          </div>
        `;
      }).join('')}
      ${sisa > 0 ? `
        <button type="button" class="rn-load-more" data-rn-act="load-more">
          ${tr('Tampilkan lebih banyak ({n} berkas tersisa)', { n: sisa })}
        </button>
      ` : ''}
    </div>
  `;
}

/**
 * Render floating footer bar
 */
export function renderFooterBar(state, pipelineResult) {
  const { files = [] } = state;
  const {
    total = 0,
    selectedCount = total,
    changedCount = 0,
    conflictCount = 0,
    invalidCount = 0,
    hasErrors = false,
  } = pipelineResult;

  if (files.length === 0) return '';

  return `
    <div class="rn-footer-bar">
      <div class="rn-footer-info">
        <b>${selectedCount}/${total}</b> ${tr('dipilih')} · <span class="rn-accent-txt"><b>${changedCount}</b> ${tr('akan diubah')}</span>
        ${conflictCount > 0 ? ` · <span class="rn-footer-error"><b>${conflictCount}</b> ${tr('konflik')}</span>` : ''}
        ${invalidCount > 0 ? ` · <span class="rn-footer-error"><b>${invalidCount}</b> ${tr('tidak valid')}</span>` : ''}
      </div>
      <div class="rn-footer-btns">
        <button type="button" class="btn btn-sec" data-rn-act="export-script" ${hasErrors || changedCount === 0 ? 'disabled' : ''} title="${esc(tr('Ekspor skrip rename (.sh / .ps1 / .bat) atau peta CSV/JSON'))}">
          ${svg('term')} ${tr('Skrip')}
        </button>
        <button type="button" class="btn btn-sec rn-zip-name-btn" data-rn-act="config-zip-name" title="${esc(tr('Ubah nama berkas .zip hasil unduhan'))}">
          <svg class="ico"><use href="#i-cog"/></svg> <span>${esc(state.exportZipName || 'Arsip_Terganti_Nama.zip')}</span>
        </button>
        <button type="button" class="btn btn-sec" data-rn-act="export-zip" ${hasErrors || changedCount === 0 ? 'disabled' : ''} title="${esc(tr('Unduh semua berkas dengan nama baru ke berkas ZIP'))}">
          <svg class="ico"><use href="#i-dl"/></svg> ${tr('Unduh ZIP')}
        </button>
        <button type="button" class="btn btn-pri" data-rn-act="apply-rename" ${hasErrors || changedCount === 0 ? 'disabled' : ''}>
          <svg class="ico"><use href="#i-pen"/></svg> ${tr('Ganti Nama ({n})', { n: changedCount })}
        </button>
      </div>
    </div>
  `;
}

/**
 * Render seluruh layar Renamer V2
 */
export function renamerView(state, pipelineResult) {
  const {
    files = [],
    rules = [],
    filter = 'all',
    extFilter = 'all',
    searchQuery = '',
    sortBy = 'name-asc',
    collisionStrategy = 'warn',
    folderPattern = '',
    previewMode = 'list',
    visibleLimit = 120,
    hasUndo = false,
    undoCount = 0,
    mobileTab = 'rules',
    collapsedRules = {},
    editingFileId = null,
    ruleImpacts = {},
    thumbMap = null,
    smartSuggestions = [],
    flashFill = null,
    dupInfo = null,
    isScanningDup = false,
  } = state;

  const {
    items = [],
    changedCount = 0,
    conflictCount = 0,
    invalidCount = 0,
  } = pipelineResult;

  const totalSize = files.reduce((acc, f) => acc + (f.size || 0), 0);
  const displayItems = filterAndSearchItems(items, filter, searchQuery, extFilter);
  const activeRuleCount = rules.filter(r => r.enabled).length;
  const masalahCount = conflictCount + invalidCount;

  return `
    <div class="rn-container rn-v2">
      <!-- Header Studio -->
      <header class="rn-header">
        <div class="rn-header-left">
          <div class="rn-title-row">
            <h2 class="rn-title">${tr('Studio Renamer')}</h2>
            <span class="rn-ver-pill">V2</span>
          </div>
          <span class="rn-subtitle">${tr('Susun aturan, lihat diff langsung, ubah ratusan berkas tanpa salah.')}</span>
        </div>
        <div class="rn-header-actions">
          ${hasUndo ? `
            <button type="button" class="btn btn-sec" data-rn-act="undo" title="${esc(tr('Riwayat sesi & Undo multi-langkah'))}">
              <svg class="ico"><use href="#i-undo"/></svg> ${tr('Undo')}${undoCount > 1 ? ` (${undoCount})` : ''}
            </button>
          ` : ''}
          <button type="button" class="btn btn-sec" data-rn-act="presets" title="${esc(tr('Buka resep & template aturan'))}">
            <svg class="ico"><use href="#i-book"/></svg> ${tr('Resep Cepat')}
          </button>
          <button type="button" class="btn btn-sec" data-rn-act="save-preset" ${rules.length === 0 ? 'disabled' : ''} title="${esc(tr('Simpan susunan aturan ini sebagai resep baru'))}">
            <svg class="ico"><use href="#i-save"/></svg> ${tr('Simpan')}
          </button>
        </div>
      </header>

      <!-- Toolbar Alat Cerdas (mengangkat semua fitur pro yang sebelumnya tersembunyi) -->
      <div class="rn-smart-bar" role="toolbar" aria-label="${esc(tr('Alat Cerdas Renamer'))}">
        <button type="button" class="rn-tool-chip rn-tool-accent" data-rn-act="tool-flashfill" title="${esc(tr('Ubah 1–2 contoh nama agar Renamer otomatis menebak polanya'))}">
          ${svg('spark')}<span>${tr('Belajar dari Contoh')}</span>
        </button>
        <button type="button" class="rn-tool-chip" data-rn-act="tool-regex" title="${esc(tr('Buka penjelas Regex & pustaka pola siap pakai'))}">
          ${svg('regex')}<span>${tr('Pustaka Regex')}</span>
        </button>
        <button type="button" class="rn-tool-chip" data-rn-act="tool-conditions" title="${esc(tr('Tambahkan syarat khusus (ekstensi, ukuran, teks) pada aturan'))}">
          ${svg('bolt')}<span>${tr('Syarat Aturan')}</span>
        </button>
        <button type="button" class="rn-tool-chip" data-rn-act="tool-duplicates" title="${esc(tr('Cari berkas kembar persis (SHA-256) atau foto mirip'))}">
          ${svg('copy')}<span>${tr('Cari Duplikat')}</span>
        </button>
        <button type="button" class="rn-tool-chip" data-rn-act="export-script" title="${esc(tr('Ekspor skrip rename (.sh / .ps1 / .bat) & peta CSV/JSON'))}">
          ${svg('term')}<span>${tr('Skrip & Peta')}</span>
        </button>
        <button type="button" class="rn-tool-chip" data-rn-act="tool-export-recipe" title="${esc(tr('Ekspor resep aturan ke berkas JSON'))}">
          ${svg('io')}<span>${tr('Ekspor JSON')}</span>
        </button>
        <button type="button" class="rn-tool-chip" data-rn-act="tool-import-recipe" title="${esc(tr('Impor resep aturan dari berkas JSON'))}">
          ${svg('io')}<span>${tr('Impor JSON')}</span>
        </button>
      </div>

      <!-- Sumber Berkas / Dropzone Hero -->
      ${files.length === 0 ? `
        <div class="rn-dropzone" id="rn-dropzone">
          <div class="rn-drop-glow" aria-hidden="true"></div>
          <div class="rn-drop-icon">
            <svg class="ico" style="width:36px;height:36px"><use href="#i-arch"/></svg>
          </div>
          <div class="rn-drop-title">${tr('Tarik & letakkan berkas, folder, atau arsip .zip di sini')}</div>
          <div class="rn-drop-sub">${tr('Mendukung foto EXIF kamera, musik ID3, dokumen, komik, catatan Hara, & ribuan berkas sekaligus')}</div>
          <div class="rn-drop-actions">
            <button type="button" class="btn btn-pri" data-rn-act="pick-files">
              <svg class="ico"><use href="#i-plus"/></svg> ${tr('Pilih Berkas / ZIP')}
            </button>
            <button type="button" class="btn btn-sec" data-rn-act="pick-folder">
              <svg class="ico"><use href="#i-arch"/></svg> ${tr('Pilih Folder')}
            </button>
            <button type="button" class="btn btn-sec" data-rn-act="import-ecosystem">
              <svg class="ico"><use href="#i-pen"/></svg> ${tr('Ekosistem Hara')}
            </button>
            <button type="button" class="btn btn-sec" data-rn-act="demo">
              <svg class="ico"><use href="#i-bulb"/></svg> ${tr('Muat Contoh')}
            </button>
          </div>
          <div class="rn-drop-caps">
            <span>EXIF Foto</span><span>ID3 Musik</span><span>Auto-ZIP</span><span>Flash Fill</span><span>Character Diff</span>
          </div>
          <input type="file" id="rn-file-input" multiple style="display:none">
          <input type="file" id="rn-folder-input" webkitdirectory multiple style="display:none">
        </div>
      ` : `
        <div class="rn-source-bar">
          <div class="rn-source-info">
            <div class="rn-source-icon"><svg class="ico"><use href="#i-arch"/></svg></div>
            <div>
              <div class="rn-source-title">${files.length} ${tr('Berkas Dimuat')}</div>
              <div class="rn-source-meta">${formatFileSize(totalSize)} · ${tr('Urutkan & saring bebas')}</div>
            </div>
          </div>
          <div class="rn-source-acts">
            <select class="rn-select-clean rn-sel-sm" id="rn-sort-select" aria-label="${esc(tr('Urutkan Asal:'))}">
              <option value="name-asc" ${sortBy === 'name-asc' ? 'selected' : ''}>${tr('Nama A–Z (Alami)')}</option>
              <option value="name-desc" ${sortBy === 'name-desc' ? 'selected' : ''}>${tr('Nama Z–A')}</option>
              <option value="date-asc" ${sortBy === 'date-asc' ? 'selected' : ''}>${tr('Tanggal Terlama')}</option>
              <option value="date-desc" ${sortBy === 'date-desc' ? 'selected' : ''}>${tr('Tanggal Terbaru')}</option>
              <option value="size-asc" ${sortBy === 'size-asc' ? 'selected' : ''}>${tr('Ukuran Terkecil')}</option>
              <option value="size-desc" ${sortBy === 'size-desc' ? 'selected' : ''}>${tr('Ukuran Terbesar')}</option>
            </select>
            <button type="button" class="btn btn-sec rn-btn-sm" data-rn-act="pick-files"><svg class="ico"><use href="#i-plus"/></svg> ${tr('Tambah')}</button>
            <button type="button" class="btn btn-sec rn-btn-sm" data-rn-act="pick-folder"><svg class="ico"><use href="#i-arch"/></svg> ${tr('Folder')}</button>
            <button type="button" class="btn btn-sec rn-btn-sm" data-rn-act="import-ecosystem"><svg class="ico"><use href="#i-pen"/></svg> ${tr('+ Ekosistem')}</button>
            <button type="button" class="btn btn-sec rn-btn-sm rn-danger-btn" data-rn-act="clear-files"><svg class="ico"><use href="#i-trash"/></svg> ${tr('Kosongkan')}</button>
          </div>
          <input type="file" id="rn-file-input" multiple style="display:none">
          <input type="file" id="rn-folder-input" webkitdirectory multiple style="display:none">
        </div>

        <!-- Saran Resep Cerdas Otomatis (Fase 4 R4.3) -->
        <div class="rn-suggest-host">${renderSmartSuggestionsBar(smartSuggestions)}</div>

        <!-- Sticky Live Sample Banner (selalu terlihat saat edit aturan) -->
        ${renderLiveSampleBanner(pipelineResult)}

        <!-- Segmented Tab khusus HP/layar sempit -->
        <div class="rn-mobile-tabs" role="tablist">
          <button type="button" role="tab" class="rn-mtab ${mobileTab === 'rules' ? 'active' : ''}" data-rn-mtab="rules" aria-selected="${mobileTab === 'rules'}">
            ${tr('Aturan')} <span>${activeRuleCount}/${rules.length}</span>
          </button>
          <button type="button" role="tab" class="rn-mtab ${mobileTab === 'preview' ? 'active' : ''}" data-rn-mtab="preview" aria-selected="${mobileTab === 'preview'}">
            ${tr('Pratinjau')} <span>${changedCount}${masalahCount ? ` · !${masalahCount}` : ''}</span>
          </button>
        </div>
      `}

      <!-- Split Workspace 2-Kolom (Desktop) / Tabbed (HP) -->
      <div class="rn-workspace ${files.length === 0 ? 'is-solo' : ''}" data-rn-mtab-active="${esc(mobileTab)}">
        <!-- Kolom Kiri: Pipeline Aturan -->
        <section class="rn-pane rn-pane-rules" aria-label="${esc(tr('Aturan Transformasi (Pipeline)'))}">
          <div class="rn-card">
            <div class="rn-card-head">
              <div class="rn-card-title">
                <svg class="ico"><use href="#i-listol"/></svg>
                ${tr('Aturan Pipeline')}
                <span class="chip chip-a" id="rn-rules-count">${activeRuleCount}/${rules.length}</span>
              </div>
              <div class="rn-actions-top">
                <select class="rn-select-clean rn-sel-sm" id="rn-collision-select" title="${esc(tr('Penanganan Tabrakan Nama'))}">
                  <option value="warn" ${collisionStrategy === 'warn' ? 'selected' : ''}>${tr('Konflik: Peringatkan')}</option>
                  <option value="auto-number-parens" ${collisionStrategy === 'auto-number-parens' ? 'selected' : ''}>${tr('Auto (1), (2)')}</option>
                  <option value="auto-number-underscore" ${collisionStrategy === 'auto-number-underscore' ? 'selected' : ''}>${tr('Auto _1, _2')}</option>
                  <option value="auto-pad-3" ${collisionStrategy === 'auto-pad-3' ? 'selected' : ''}>${tr('Auto _001, _002')}</option>
                  <option value="auto-date-suffix" ${collisionStrategy === 'auto-date-suffix' ? 'selected' : ''}>${tr('Auto + Tanggal')}</option>
                  <option value="skip-conflict" ${collisionStrategy === 'skip-conflict' ? 'selected' : ''}>${tr('Lewati Berkas Bentrok')}</option>
                </select>
                ${rules.length > 0 ? `
                  <button type="button" class="rn-btn-micro rn-danger" data-rn-act="clear-rules" title="${esc(tr('Hapus semua aturan'))}">${svg('x')}</button>
                ` : ''}
                <button type="button" class="btn btn-pri rn-btn-sm" data-rn-act="add-rule">
                  <svg class="ico"><use href="#i-plus"/></svg> ${tr('Aturan')}
                </button>
              </div>
            </div>

            <!-- Quick Actions 1-Ketuk tambah aturan umum tanpa modal -->
            <div class="rn-quick-bar">
              <span class="rn-quick-lbl">${tr('Cepat:')}</span>
              <button type="button" class="rn-qchip" data-rn-quick="replace">+ ${tr('Ganti Teks')}</button>
              <button type="button" class="rn-qchip" data-rn-quick="numbering">+ ${tr('Nomor Pro')}</button>
              <button type="button" class="rn-qchip" data-rn-quick="smart-date">+ ${tr('Tanggal Cerdas')}</button>
              <button type="button" class="rn-qchip" data-rn-quick="list-rename">+ ${tr('Daftar Nama')}</button>
              <button type="button" class="rn-qchip" data-rn-quick="split-reorder">+ ${tr('Potong & Susun')}</button>
              <button type="button" class="rn-qchip" data-rn-quick="transliterate">+ ${tr('Slugify / Peta')}</button>
              <button type="button" class="rn-qchip" data-rn-quick="insert">+ ${tr('Awalan/Akhiran')}</button>
              <button type="button" class="rn-qchip" data-rn-quick="token">+ ${tr('Token')}</button>
            </div>

            <div class="rn-rules-list">
              ${rules.length === 0 ? `
                <div class="rn-empty-rules">
                  ${tr('Belum ada aturan aktif. Ketuk tombol Cepat di atas atau pilih "Resep Cepat".')}
                </div>
              ` : rules.map((rule, idx) => {
                const meta = RULE_METADATA[rule.type] || { label: rule.type, icon: 'i-cog' };
                const isCollapsed = !!collapsedRules[rule.id];
                const dampak = ruleImpacts[rule.id] || 0;
                const punyaSyarat = !!(rule.when && Array.isArray(rule.when.conds) && rule.when.conds.length > 0);
                return `
                  <div class="rn-rule-item ${rule.enabled ? '' : 'disabled'} ${isCollapsed ? 'is-collapsed' : ''}"
                       draggable="true" data-rule-card="${esc(rule.id)}" data-rn-rrow="${esc(rule.id)}">
                    <div class="rn-rule-header-row">
                      <div class="rn-rule-left">
                        <span class="rn-drag-handle" title="${esc(tr('Seret untuk ubah urutan aturan'))}">${svg('grip')}</span>
                        <span class="rn-rule-step">${idx + 1}</span>
                        <input type="checkbox" class="rn-rule-chk" data-rn-act="toggle-rule" data-rn-id="${esc(rule.id)}" ${rule.enabled ? 'checked' : ''} aria-label="${esc(tr('Aktifkan/nonaktifkan aturan'))}">
                        <button type="button" class="rn-rule-head-btn" data-rn-act="toggle-collapse" data-rn-id="${esc(rule.id)}">
                          <span class="rn-rule-tag">${esc(meta.label)}</span>
                          <span class="rn-rule-summary" data-rn-rsummary="${esc(rule.id)}">${esc(ringkasAturan(rule))}</span>
                        </button>
                      </div>
                      <div class="rn-rule-right">
                        ${punyaSyarat ? `<span class="rn-cond-pill" title="${esc(tr('Aturan bersyarat aktif'))}">${svg('bolt')}</span>` : ''}
                        <span class="rn-impact-pill ${dampak > 0 ? 'on' : ''}" data-rn-impact="${esc(rule.id)}" title="${esc(tr('Jumlah berkas yang berubah oleh langkah ini'))}">${dampak}</span>
                        <button type="button" class="rn-btn-micro" data-rn-act="dup-rule" data-rn-id="${esc(rule.id)}" title="${esc(tr('Duplikat aturan'))}">${svg('copy')}</button>
                        <button type="button" class="rn-btn-micro" data-rn-act="move-up" data-rn-id="${esc(rule.id)}" ${idx === 0 ? 'disabled' : ''} title="${esc(tr('Pindah ke atas'))}">▲</button>
                        <button type="button" class="rn-btn-micro" data-rn-act="move-down" data-rn-id="${esc(rule.id)}" ${idx === rules.length - 1 ? 'disabled' : ''} title="${esc(tr('Pindah ke bawah'))}">▼</button>
                        <button type="button" class="rn-btn-micro rn-chev-btn" data-rn-act="toggle-collapse" data-rn-id="${esc(rule.id)}" title="${esc(isCollapsed ? tr('Buka pengaturan') : tr('Lipat pengaturan'))}">${svg('chev')}</button>
                        <button type="button" class="rn-btn-micro rn-danger" data-rn-act="del-rule" data-rn-id="${esc(rule.id)}" title="${esc(tr('Hapus aturan'))}">${svg('x')}</button>
                      </div>
                    </div>
                    ${!isCollapsed ? `<div class="rn-rule-body">${renderRuleInputs(rule)}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>

            <!-- Panel Auto-Organize Subfolder (R3.1) -->
            <div class="rn-org-box">
              <div class="rn-org-head">
                <span class="rn-org-title">${svg('folder')}<span>${tr('Auto-Organize Subfolder')}</span></span>
                ${folderPattern ? `<button type="button" class="rn-sel-link" data-rn-folder-preset="">${tr('Matikan')}</button>` : ''}
              </div>
              <input type="text" class="rn-input-text rn-mono-in" id="rn-folder-pattern" value="${esc(folderPattern)}" placeholder="${esc(tr('Contoh: {year}/{month} atau {artist}/{album}'))}">
              <div class="rn-tokens-bar">
                ${PRESET_SUBFOLDER.map(pr => `
                  <button type="button" class="rn-token-chip ${folderPattern === pr.pattern ? 'active' : ''}" data-rn-folder-preset="${esc(pr.pattern)}">${esc(tr(pr.label))}</button>
                `).join('')}
              </div>
            </div>
          </div>
        </section>

        <!-- Kolom Kanan: Live Diff Preview & Pohon Folder -->
        <section class="rn-pane rn-pane-preview" aria-label="${esc(tr('Live Preview'))}">
          <div class="rn-card">
            <div class="rn-card-head">
              <div class="rn-card-title">
                <svg class="ico"><use href="#i-search"/></svg>
                ${previewMode === 'tree' ? tr('Pohon Folder') : tr('Pratinjau Diff')}
              </div>
              <div class="rn-actions-top">
                <div class="rn-pmode-seg" role="group" aria-label="${esc(tr('Mode Pratinjau'))}">
                  <button type="button" class="rn-pmode-btn ${previewMode === 'list' ? 'active' : ''}" data-rn-pmode="list" title="${esc(tr('Tampilan Daftar Diff'))}">${tr('Daftar')}</button>
                  <button type="button" class="rn-pmode-btn ${previewMode === 'tree' ? 'active' : ''}" data-rn-pmode="tree" title="${esc(tr('Tampilan Pohon Folder'))}">${svg('tree')}<span>${tr('Pohon')}</span></button>
                </div>
                <input type="text" class="rn-input-text rn-search-in" id="rn-search-preview" placeholder="${esc(tr('Cari berkas…'))}" value="${esc(searchQuery)}">
              </div>
            </div>

            <div class="rn-table-toolbar">
              <div class="rn-filter-tabs">
                ${renderFilterTabsContent(state, pipelineResult)}
              </div>
              ${files.length > 0 ? `
                <div class="rn-sel-tools">
                  <button type="button" class="rn-sel-link" data-rn-act="select-all">${tr('Pilih Semua')}</button>
                  <button type="button" class="rn-sel-link" data-rn-act="select-changed">${tr('Hanya Berubah')}</button>
                  <button type="button" class="rn-sel-link" data-rn-act="invert-select">${tr('Balik')}</button>
                </div>
              ` : ''}
            </div>

            <div class="rn-ext-host">${renderExtChips(files, extFilter)}</div>
            <div class="rn-ff-host">${renderFlashFillBanner(flashFill)}</div>
            <div class="rn-dup-host">${renderDuplicateBanner(dupInfo, isScanningDup)}</div>
            <div class="rn-conflict-host">${renderConflictPanel(pipelineResult)}</div>

            <div class="rn-table-container">
              ${renderTableContainerContent(displayItems, files.length, { editingId: editingFileId, thumbMap, previewMode, visibleLimit, dupByFileId: dupInfo ? dupInfo.byFileId : null })}
            </div>
          </div>
        </section>
      </div>

      <!-- Bilah Aksi Bawah -->
      ${renderFooterBar(state, pipelineResult)}
    </div>
  `;
}
