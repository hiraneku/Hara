/**
 * Modul Hamoji — Kaomoji, Emoticon, ASCII Art & Stiker Interaktif untuk Catatan Hara
 *
 * Fitur:
 * 1. Moji Kustom Terisi Lengkap (40+ varian estetik sesuai referensi Pinterest) + Pembuat Kustom.
 * 2. Kustom Moji eksklusif Mode Stiker (mencegah kerusakan simbol unicode kompleks pada teks).
 * 3. Stiker Transparan Murni tanpa background/box (menyatu alami dengan kanvas catatan).
 * 4. Sistem Pemilihan Warna Persis Catatan:
 *    - Strip palet warna umum (WARNA_UMUM)
 *    - Roda warna interaktif (lingkaran pelangi per-piksel + slider gelap-terang)
 *    - Kolom input kode hex / rgb / hsl dengan tombol Pakai & Bawaan
 *    - Pembaruan warna langsung (live update) ke stiker yang sedang dipilih di kanvas
 */

import { state } from '../core/store.js?v=20261211140952';
import { touch } from './note-model.js?v=20261211140952';
import { saveSoon } from './editor/cleanup.js?v=20261211140952';
import { openPop, closeAll } from './menus/pop.js?v=20261211140952';
import { esc } from '../core/dom.js?v=20261211140952';
import { toast } from '../core/toast.js?v=20261211140952';
import { t as tr } from '../core/i18n.js?v=20261211140952';
import { ensureCaret, sel, docEl } from './editor/caret.js?v=20261211140952';
import { refresh } from './editor/cleanup.js?v=20261211140952';
import { normalizeWarna, hslKeRgb } from './editor/warna.js?v=20261211140952';
import { WARNA_UMUM, hexKeHsl, hslKeHex } from './menus/warna.js?v=20261211140952';
import { bukaStudioGambar } from './hamoji-gambar.js?v=20261211140952';

const STORAGE_MODE_KEY = 'hara.hamoji.mode';
import {
  muatCustomHamoji, setDaftarCustomHamoji,
  hitungJangkarStiker, ukurBlokEditor, selaraskanPosisiStiker,
} from './hamoji-ringan.js?v=20261211140952';
export { muatCustomHamoji, setDaftarCustomHamoji };
const STORAGE_CUSTOM_KEY = 'hara.hamoji.custom';
const STORAGE_COLOR_KEY = 'hara.hamoji.color';

import {
  HAMOJI_STICKER_SVGS, CUSTOM_MOJI_TEMPLATES, HAMOJI_CUSTOM_PRESETS,
  HAMOJI_LIBRARY, HAMOJI_CATEGORIES,
} from './hamoji-data.js?v=20261211140952';
export {
  HAMOJI_STICKER_SVGS, CUSTOM_MOJI_TEMPLATES, HAMOJI_CUSTOM_PRESETS,
  HAMOJI_LIBRARY, HAMOJI_CATEGORIES,
};

/* ── State Hamoji ── */
let _currentMode = (function () {
  try {
    return localStorage.getItem(STORAGE_MODE_KEY) || 'text';
  } catch (e) {
    return 'text';
  }
})();

let _currentColor = (function () {
  try {
    return localStorage.getItem(STORAGE_COLOR_KEY) || '';
  } catch (e) {
    return '';
  }
})();

let _currentCategory = 'semua';
let _searchQuery = '';
let _wheelOpen = false;

export function getHamojiMode() {
  return _currentMode;
}

export function setHamojiMode(mode) {
  _currentMode = mode === 'sticker' ? 'sticker' : 'text';
  try {
    localStorage.setItem(STORAGE_MODE_KEY, _currentMode);
  } catch (e) {}
}

export function getHamojiColor() {
  return _currentColor;
}

export function setHamojiColor(color) {
  _currentColor = color || '';
  try {
    localStorage.setItem(STORAGE_COLOR_KEY, _currentColor);
  } catch (e) {}
}

/* muatCustomHamoji & setDaftarCustomHamoji diimpor + di-re-export dari hamoji-ringan.js */

export function simpanCustomHamoji(item) {
  try {
    const list = muatCustomHamoji();
    const idBaru = item.id || ((item.dataUrl ? 'drawn-' : 'custom-') + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
    const entri = {
      id: idBaru,
      text: item.text || `:${(item.name || 'stiker').toLowerCase().replace(/[^a-z0-9]+/g, '-')}:`,
      name: item.name || 'Kustom Baru',
      cat: 'custom',
      isCustom: true,
      isDrawn: !!item.dataUrl,
      ...(item.dataUrl ? { dataUrl: item.dataUrl, warna: item.warna || '' } : {}),
      tags: item.tags || `${item.name || ''} kustom custom gambar stiker user`.trim(),
    };
    const idxLama = list.findIndex(x => x.id === idBaru);
    if (idxLama >= 0) list[idxLama] = entri;
    else list.unshift(entri);
    localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(list));
    return list;
  } catch (e) {
    return [];
  }
}

export function hapusCustomHamoji(id) {
  try {
    let list = muatCustomHamoji();
    list = list.filter(x => x.id !== id);
    localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(list));
    return list;
  } catch (e) {
    return [];
  }
}

/* ── Pengambilan Koleksi Hamoji Aktif (Eksklusif 40 Stiker Gambar Referensi) ── */
export function getFilteredHamojiList(cat = _currentCategory, query = _searchQuery) {
  const userCustomList = muatCustomHamoji();
  
  let all = [];
  if (cat === 'semua' || cat === 'custom') {
    all = [...userCustomList, ...HAMOJI_CUSTOM_PRESETS];
  } else {
    all = HAMOJI_CUSTOM_PRESETS.filter(item => item.cat === cat || item.subCat === cat);
    if (all.length === 0) {
      all = [...userCustomList, ...HAMOJI_CUSTOM_PRESETS];
    }
  }

  // Hilangkan duplikasi jika ada
  const seen = new Set();
  all = all.filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });

  if (query && query.trim()) {
    const q = query.toLowerCase().trim();
    all = all.filter(
      item =>
        (item.text && item.text.toLowerCase().includes(q)) ||
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.tags && item.tags.toLowerCase().includes(q))
    );
  }

  return all;
}

/* ── Renderer Visual Moji Kustom & Stiker (Vektor SVG + Gambar Tangan Pengguna) ── */
export function renderCustomMojiHtml(idOrText, textFallback = '', color = '', imgData = '') {
  if (imgData) {
    return `<img class="hamoji-drawn-img" src="${esc(imgData)}" alt="${esc(textFallback || 'stiker')}" draggable="false">`;
  }
  const userList = muatCustomHamoji();
  const userItem = userList.find(u => u && (u.id === idOrText || u.text === idOrText));
  if (userItem && userItem.dataUrl) {
    return `<img class="hamoji-drawn-img" src="${esc(userItem.dataUrl)}" alt="${esc(userItem.name || textFallback || 'stiker')}" draggable="false">`;
  }

  let template = CUSTOM_MOJI_TEMPLATES[idOrText];
  if (!template) {
    const foundId = Object.keys(CUSTOM_MOJI_TEMPLATES).find(
      k => CUSTOM_MOJI_TEMPLATES[k].text === idOrText || CUSTOM_MOJI_TEMPLATES[k].text === textFallback
    );
    if (foundId) template = CUSTOM_MOJI_TEMPLATES[foundId];
  }

  const colorStyle = color ? `color:${esc(color)};` : '';
  if (template && template.svg) {
    return `<span class="hamoji-custom-graphic" style="${colorStyle}">${template.svg}</span>`;
  }
  if (template && template.html) {
    return `<span class="hamoji-custom-graphic" style="${colorStyle}">${template.html}</span>`;
  }
  return `<span class="hamoji-stk-text" style="${colorStyle}">${esc(textFallback || idOrText || '')}</span>`;
}

/* ── Mode 1: Sisipkan sebagai Teks Biasa ── */
export function sisipkanHamojiTeks(text, color = _currentColor) {
  const currentNote = state.notes.find(n => n.id === state.openId);
  const r = ensureCaret();

  const nodeToInsert = color
    ? (() => {
        const span = document.createElement('span');
        span.style.color = color;
        span.textContent = text;
        return span;
      })()
    : document.createTextNode(text);

  if (!r) {
    const doc = docEl();
    if (doc) {
      const p = doc.querySelector('.b-p:last-child') || doc.firstElementChild;
      if (p) {
        if (color) {
          p.appendChild(document.createTextNode(' '));
          p.appendChild(nodeToInsert);
        } else {
          p.appendChild(document.createTextNode(' ' + text));
        }
      } else {
        doc.innerHTML += `<div class="b-p">${color ? `<span style="color:${esc(color)}">${esc(text)}</span>` : esc(text)}</div>`;
      }
    }
  } else {
    r.deleteContents();
    r.insertNode(nodeToInsert);
    r.setStartAfter(nodeToInsert);
    r.setEndAfter(nodeToInsert);
    const s = sel();
    if (s) {
      s.removeAllRanges();
      s.addRange(r);
    }
  }

  refresh();
  if (currentNote) {
    touch(currentNote);
    saveSoon();
  }
  toast(tr('Disisipkan: {text}', { text }));
}

/* ── Mode 2: Tempelkan sebagai Stiker Interaktif (Tanpa Background) ── */
export function tambahStikerHamoji(text, color = _currentColor, customId = '') {
  const note = state.notes.find(n => n.id === state.openId);
  if (!note) return;

  if (!Array.isArray(note.stickers)) {
    note.stickers = [];
  }

  if (!customId) {
    const found = HAMOJI_CUSTOM_PRESETS.find(p => p.text === text.trim() || p.id === text.trim());
    if (found) customId = found.id;
  }

  const scrollTop = (typeof window !== 'undefined' && typeof window.scrollY === 'number' && window.scrollY > 0)
    ? window.scrollY
    : ((document.documentElement && document.documentElement.scrollTop) || (document.getElementById('wrap')?.scrollTop) || 0);

  let startX = 24;
  let startY = Math.max(20, Math.min(scrollTop + 70, 500));

  if (note.stickers.length > 0) {
    const offset = (note.stickers.length % 5) * 18;
    startX += offset;
    startY += offset;
  }

  const userItem = customId ? muatCustomHamoji().find(u => u.id === customId) : null;
  const isDrawn = !!(userItem && userItem.dataUrl);

  const jangkar = hitungJangkarStiker({ x: startX, y: startY }, ukurBlokEditor());
  const newSticker = {
    id: 'stk_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    text: (text || (userItem && userItem.name) || 'stiker').trim(),
    customId: customId || '',
    ...(isDrawn ? { imgData: userItem.dataUrl } : {}),
    x: startX,
    y: startY,
    ...(jangkar ? { anchorBid: jangkar.anchorBid, anchorDy: jangkar.anchorDy } : {}),
    size: isDrawn ? 64 : 26,
    color: color || '',
    rot: 0,
  };

  note.stickers.push(newSticker);
  touch(note);
  saveSoon();

  sinkronkanStikerLayer(note);

  setTimeout(() => {
    pilihStiker(newSticker.id);
  }, 40);

  toast(tr('Stiker ditempelkan'));
  return newSticker;
}

export function hapusStikerHamoji(id) {
  const note = state.notes.find(n => n.id === state.openId);
  if (!note || !Array.isArray(note.stickers)) return;
  note.stickers = note.stickers.filter(s => s.id !== id);
  touch(note);
  saveSoon();
  sinkronkanStikerLayer(note);
}

export function ubahWarnaStiker(id, color) {
  const note = state.notes.find(n => n.id === state.openId);
  if (!note || !Array.isArray(note.stickers)) return;
  const s = note.stickers.find(item => item.id === id);
  if (s) {
    s.color = color || '';
    touch(note);
    saveSoon();
    sinkronkanStikerLayer(note);
    pilihStiker(id);
  }
}

export function ubahRotasiStiker(id, rot) {
  const note = state.notes.find(n => n.id === state.openId);
  if (!note || !Array.isArray(note.stickers)) return;
  const s = note.stickers.find(item => item.id === id);
  if (s) {
    s.rot = typeof rot === 'number' ? Math.round(rot) : 0;
    touch(note);
    saveSoon();
    sinkronkanStikerLayer(note);
    pilihStiker(id);
  }
}

/* ── Render HTML Layer Stiker untuk Catatan (Tanpa Background) ── */
export function renderStickersHtml(stickers) {
  if (!Array.isArray(stickers) || stickers.length === 0) return '';
  return stickers.map(s => {
    const content = renderCustomMojiHtml(s.customId || s.text, s.text, s.color, s.imgData || '');
    const rot = typeof s.rot === 'number' ? s.rot : 0;
    const pakaiGambar = !!(s.imgData || (s.customId && String(s.customId).startsWith('drawn-')));
    const bidAttr = s.anchorBid ? ` data-anchor-bid="${esc(s.anchorBid)}"` : '';
    return `
      <div class="hamoji-sticker${pakaiGambar ? ' is-drawn-stk' : ''}" data-stk-id="${esc(s.id)}" data-custom-id="${esc(s.customId || '')}"${bidAttr} style="left:${s.x || 0}px;top:${s.y || 0}px;--stk-size:${s.size || 26}px;--stk-rot:${rot}deg;transform:rotate(${rot}deg);transform-origin:center center;">
        <div class="hamoji-stk-body">
          ${content}
        </div>
        <div class="hamoji-stk-ctrls">
          <div class="hamoji-stk-rot-stem"></div>
          <button type="button" class="hamoji-stk-rot-btn" data-stk-act="rotate" title="${tr('Putar Stiker')}" aria-label="${tr('Putar Stiker')}">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
            </svg>
          </button>
          <button type="button" class="hamoji-stk-del" data-stk-act="del" aria-label="${tr('Hapus Stiker')}"><svg class="ico"><use href="#i-x"/></svg></button>
          ${pakaiGambar ? '' : `
          <button type="button" class="hamoji-stk-color-btn" data-stk-act="color" title="${tr('Ganti Warna')}">
            <span class="hamoji-stk-color-dot" style="background:${esc(s.color || 'var(--text)')}"></span>
          </button>`}
          <div class="hamoji-stk-resize" data-stk-act="resize" title="${tr('Ubah Ukuran')}"></div>
        </div>
      </div>
    `;
  }).join('');
}

export function sinkronkanStikerLayer(note) {
  const layer = document.getElementById('hamoji-stickers-layer');
  if (layer && note) {
    layer.innerHTML = renderStickersHtml(note.stickers);
    selaraskanPosisiStiker(note.stickers);
  }
}

export function pilihStiker(id) {
  batalkanPilihanStiker();
  const el = document.querySelector(`.hamoji-sticker[data-stk-id="${id}"]`);
  if (el) {
    el.classList.add('selected');
  }
}

export function batalkanPilihanStiker() {
  document.querySelectorAll('.hamoji-sticker.selected').forEach(el => {
    el.classList.remove('selected');
  });
}

/* ── Roda Warna Interaktif Hamoji (Persis Warna Catatan) ── */
const RODA_PX = 160;
let hRodaH = 0, hRodaS = 0, hRodaL = 0.55;
let hDiskCv = null, hDiskL = null, hDiskPx = 0;

function hCakramRoda(l, px) {
  if (hDiskCv && hDiskL === l && hDiskPx === px) return hDiskCv;
  const off = document.createElement('canvas');
  off.width = px; off.height = px;
  const c2 = off.getContext('2d');
  if (!c2) return null;
  const R = px / 2;
  const img = c2.createImageData(px, px);
  const dat = img.data;
  const PI2 = Math.PI * 2;
  const bulu = Math.max(1, px / RODA_PX);
  for (let y = 0; y < px; y++) {
    const dy = y - R + 0.5;
    for (let x = 0; x < px; x++) {
      const dx = x - R + 0.5;
      const d = Math.hypot(dx, dy);
      if (d > R + bulu) continue;
      const alfa = d > R - bulu ? Math.max(0, Math.min(1, (R + bulu - d) / (2 * bulu))) : 1;
      const hue = (Math.atan2(dy, dx) + PI2) % PI2 * 180 / Math.PI;
      const jenuh = Math.min(1, d / R);
      const [rr, gg, bb] = hslKeRgb(hue, jenuh, l);
      const i = (y * px + x) * 4;
      dat[i] = rr; dat[i + 1] = gg; dat[i + 2] = bb;
      dat[i + 3] = Math.round(alfa * 255);
    }
  }
  c2.putImageData(img, 0, 0);
  hDiskCv = off; hDiskL = l; hDiskPx = px;
  return off;
}

function hRodaGambar(cv, h, s, l) {
  const c2 = cv.getContext ? cv.getContext('2d') : null;
  if (!c2) return;
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const px = Math.max(1, Math.round(RODA_PX * dpr));
  if (cv.width !== px || cv.height !== px) { cv.width = px; cv.height = px; }
  const off = hCakramRoda(l, px);
  if (!off) return;
  c2.clearRect(0, 0, px, px);
  c2.drawImage(off, 0, 0);
  const R = px / 2;
  const sk = px / RODA_PX;
  const mr = 6 * sk;
  const rad = h * Math.PI / 180;
  const jarak = Math.max(0, Math.min(1, s)) * (R - mr - 2 * sk);
  const tx = R + Math.cos(rad) * jarak;
  const ty = R + Math.sin(rad) * jarak;
  const gores = (r, w, warna) => {
    c2.lineWidth = w; c2.strokeStyle = warna;
    c2.beginPath(); c2.arc(tx, ty, r, 0, Math.PI * 2); c2.stroke();
  };
  gores(mr, 4 * sk, 'rgba(0,0,0,.55)');
  gores(mr, 2 * sk, '#fff');
}

function pasangRodaHamoji() {
  const cv = document.getElementById('hamoji-roda-w');
  const g = document.getElementById('hamoji-roda-g');
  const hex = document.getElementById('hamoji-warna-hex');
  const chip = document.getElementById('hamoji-warna-chip');
  if (!cv || !g || !hex) return;

  const hexVal = _currentColor || '#e53935';
  const awal = hexKeHsl(normalizeWarna(hexVal) || '#e53935');
  hRodaH = awal[0]; hRodaS = awal[1]; hRodaL = awal[2];
  if (chip) chip.style.background = hexVal;
  hex.value = hexVal;
  g.value = Math.round(hRodaL * 100);
  hRodaGambar(cv, hRodaH, hRodaS, hRodaL);

  if (cv.dataset.rodaHamoji) return;
  cv.dataset.rodaHamoji = '1';

  const ambilPosisi = e => {
    const rc = cv.getBoundingClientRect();
    if (!rc || !rc.width) return;
    const dx = (e.clientX || rc.left + rc.width / 2) - (rc.left + rc.width / 2);
    const dy = (e.clientY || rc.top + rc.height / 2) - (rc.top + rc.height / 2);
    if (Math.hypot(dx, dy) > rc.width / 2) return;
    hRodaH = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    hRodaS = Math.min(1, Math.hypot(dx, dy) / (rc.width / 2));
    const newHex = hslKeHex(hRodaH, hRodaS, hRodaL);
    if (chip) chip.style.background = newHex;
    hex.value = newHex;
    hRodaGambar(cv, hRodaH, hRodaS, hRodaL);
    terapkanWarnaHamoji(newHex);
  };

  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    ambilPosisi(e);
    if (cv.setPointerCapture && e.pointerId !== undefined) {
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });

  cv.addEventListener('pointermove', e => {
    if (e.buttons) ambilPosisi(e);
  });

  g.addEventListener('input', () => {
    hRodaL = Number(g.value) / 100;
    const newHex = hslKeHex(hRodaH, hRodaS, hRodaL);
    if (chip) chip.style.background = newHex;
    hex.value = newHex;
    hRodaGambar(cv, hRodaH, hRodaS, hRodaL);
    terapkanWarnaHamoji(newHex);
  });

  hex.addEventListener('input', () => {
    const c = normalizeWarna(hex.value);
    if (c) {
      const [hh, ss, ll] = hexKeHsl(c);
      hRodaH = hh; hRodaS = ss; hRodaL = ll;
      if (chip) chip.style.background = c;
      hRodaGambar(cv, hRodaH, hRodaS, hRodaL);
      terapkanWarnaHamoji(c);
    }
  });
}

function terapkanWarnaHamoji(hex) {
  setHamojiColor(hex);
  const preview = document.getElementById('hamoji-warna-preview');
  if (preview) preview.style.background = hex || 'transparent';

  // Highlight swatch strip
  document.querySelectorAll('[data-hamoji-set-color]').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.hamojiSetColor === hex);
  });

  // Update preview di kartu
  document.querySelectorAll('.hamoji-item-text, .hamoji-custom-graphic').forEach(el => {
    el.style.color = hex || 'inherit';
  });

  // Jika stiker di kanvas terpilih, ubah warnanya secara live
  const selStk = document.querySelector('.hamoji-sticker.selected');
  if (selStk) {
    ubahWarnaStiker(selStk.dataset.stkId, hex);
  }
}

/* ── Dialog / Panel UI Hamoji ── */
export function panelHamojiHtml() {
  const mode = getHamojiMode();
  const list = getFilteredHamojiList(_currentCategory, _searchQuery);
  const isSticker = mode === 'sticker';
  const isCustomTab = _currentCategory === 'custom';

  return `
    <div class="rn-modal-box hamoji-modal">
      <!-- Header Panel -->
      <div class="hamoji-header-row">
        <div class="hamoji-title-box">
          <svg class="ico"><use href="#i-smile"/></svg>
          <h3 class="hamoji-title-text">Hamoji</h3>
          <span class="hamoji-mode-pill ${isSticker ? 'is-sticker' : ''}">
            ${isSticker ? tr('Stiker') : tr('Teks')}
          </span>
        </div>
        <button class="iconbtn" data-pop-close aria-label="${tr('Tutup')}" style="width:28px;height:28px">
          <svg class="ico"><use href="#i-x"/></svg>
        </button>
      </div>

      <!-- Segmented Control Mode Toggle + Tombol Studio Gambar -->
      <div class="hamoji-seg-bar">
        <div class="hamoji-seg">
          <button type="button" class="hamoji-seg-btn ${!isSticker ? 'active' : ''}" data-hamoji-set-mode="text">
            <svg class="ico"><use href="#i-txt"/></svg>
            <span>${tr('Mode Teks')}</span>
          </button>
          <button type="button" class="hamoji-seg-btn ${isSticker ? 'active' : ''}" data-hamoji-set-mode="sticker">
            <svg class="ico"><use href="#i-sticker"/></svg>
            <span>${tr('Mode Stiker')}</span>
          </button>
        </div>
        <button type="button" class="hamoji-draw-trigger" id="hamoji-open-studio" title="${tr('Gambar emoji atau stikermu sendiri')}">
          <svg class="ico"><use href="#i-pen"/></svg>
          <span>${tr('Gambar Sendiri')}</span>
        </button>
      </div>

      <!-- Caption Hint -->
      <div class="hamoji-hint-row">
        ${isCustomTab
          ? tr('Kustom Moji otomatis ditempelkan sebagai stiker transparan (tanpa background).')
          : isSticker
          ? tr('Klik untuk menempelkan stiker transparan bebas di catatan.')
          : tr('Klik untuk menyisipkan karakter pada posisi kursor.')}
      </div>

      <!-- Pemilihan Warna (Persis Seperti Pemilihan Warna Teks Catatan) -->
      <div class="hamoji-color-section">
        <div class="hamoji-color-header">
          <span class="hamoji-color-title">${tr('Pilih Warna')}</span>
          <span class="hamoji-color-preview-chip" id="hamoji-warna-preview" style="background:${_currentColor || 'transparent'}"></span>
          <button type="button" class="hamoji-toggle-wheel-btn ${_wheelOpen ? 'active' : ''}" id="hamoji-toggle-wheel" title="${tr('Buka / Tutup Roda Warna')}">
            <svg class="ico"><use href="#i-palette"/></svg>
            <span>${tr('Roda Warna')}</span>
          </button>
          ${_currentColor ? `
            <button type="button" class="hamoji-clear-color-btn" id="hamoji-clear-color" title="${tr('Reset ke Warna Bawaan')}">
              ${tr('Bawaan')}
            </button>
          ` : ''}
        </div>

        <!-- Strip Palet Warna Umum (WARNA_UMUM) -->
        <div class="wpal hamoji-wpal">
          ${WARNA_UMUM.map(w => {
            const on = _currentColor === w;
            return `
              <button type="button" class="wsw${on ? ' on' : ''}" data-hamoji-set-color="${w}"
                title="${w}" aria-label="${w}" style="background:${w};width:28px;height:28px;"></button>
            `;
          }).join('')}
        </div>

        <!-- Roda Warna & Input Hex Bebas (Expandable) -->
        <div class="hamoji-wheel-box" id="hamoji-wheel-box" style="display:${_wheelOpen ? 'block' : 'none'}">
          <div class="wroda">
            <canvas id="hamoji-roda-w" class="wroda-l" width="160" height="160"
              role="img" aria-label="${tr('Roda warna: ketuk untuk memilih rona dan jenuh')}"></canvas>
            <div class="wroda-s" style="height:160px">
              <input type="range" id="hamoji-roda-g" min="0" max="100" value="55"
                style="width:160px" aria-label="${tr('Gelap terang')}">
            </div>
          </div>
          <div class="wcus" style="padding:6px 0 0">
            <span class="wchip" id="hamoji-warna-chip" style="background:${_currentColor || 'var(--text)'}"></span>
            <input id="hamoji-warna-hex" class="pop-in whex" value="${_currentColor || '#e53935'}"
              placeholder="#3b82f6 / rgb(...)" autocomplete="off" spellcheck="false" style="font-size:12px;height:32px">
            <button type="button" class="btn btn-sec wpakai" id="hamoji-warna-pakai" style="height:32px;font-size:12px">${tr('Terapkan')}</button>
          </div>
        </div>
      </div>

      <!-- Search Input -->
      <div class="hamoji-search-box">
        <svg class="ico hamoji-search-ico"><use href="#i-search"/></svg>
        <input type="text" class="hamoji-search-input" id="hamoji-search" placeholder="${tr('Cari kaomoji atau simbol...')}" value="${esc(_searchQuery)}">
      </div>

      <!-- Kategori Chips -->
      <div class="hamoji-cats-row">
        ${HAMOJI_CATEGORIES.map(c => `
          <button type="button" class="hamoji-cat-chip ${c.id === _currentCategory ? 'active' : ''}" data-hamoji-cat="${c.id}">
            ${tr(c.label)}
          </button>
        `).join('')}
      </div>

      <!-- Grid Daftar Kaomoji & Art -->
      <div class="hamoji-grid-wrap">
        ${list.length === 0 ? `
          <div style="grid-column: 1 / -1; padding: 36px 16px; text-align: center; color: var(--muted); font-size: 13px">
            ${tr('Tidak ada karakter yang cocok.')}
          </div>
        ` : list.map(item => {
          const isWide = item.cat === 'ascii' || (item.text && item.text.length > 13);
          const isCustom = item.cat === 'custom' || item.isCustom || isCustomTab;
          const isMilikUser = !!(item.id && (String(item.id).startsWith('custom-') || String(item.id).startsWith('drawn-')));
          const customId = item.id || '';
          const previewHtml = (isCustom || item.html || item.dataUrl)
            ? renderCustomMojiHtml(customId || item.text, item.text, _currentColor, item.dataUrl || '')
            : `<div class="hamoji-item-text" style="${_currentColor ? `color:${esc(_currentColor)};` : ''}">${esc(item.text)}</div>`;

          return `
            <div class="hamoji-card-wrap">
              <button type="button" class="hamoji-item-card ${isWide ? 'is-wide' : ''} ${isCustom ? 'is-custom-stk' : ''}" data-hamoji-insert="${esc(item.text)}" data-custom-id="${esc(customId)}" data-is-custom="${isCustom ? '1' : '0'}" title="${isCustom ? tr('Stiker Gambar Kustom (Klik untuk tempel)') : esc(item.name || '')}">
                <div class="hamoji-item-preview-box">
                  ${previewHtml}
                </div>
                <div class="hamoji-item-name">${esc(item.name || '')}</div>
                ${isCustom ? `<span class="hamoji-stk-badge">${tr('Stiker')}</span>` : ''}
              </button>
              ${isMilikUser ? `
                <div class="hamoji-card-tools">
                  ${item.dataUrl ? `<button type="button" class="hamoji-card-mini" data-edit-custom="${esc(customId)}" title="${tr('Edit gambar')}" aria-label="${tr('Edit gambar')}">✎</button>` : ''}
                  <button type="button" class="hamoji-card-mini is-del" data-del-custom="${esc(customId)}" title="${tr('Hapus dari koleksi')}" aria-label="${tr('Hapus dari koleksi')}"><svg class="ico"><use href="#i-x"/></svg></button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <!-- Form Tambah Kaomoji Kustom (Eksklusif Mode Stiker) -->
      <div class="hamoji-custom-add-box">
        <input type="text" class="hamoji-custom-input" id="hamoji-new-in" placeholder="${tr('Ketik kaomoji buatanmu sendiri... (mode stiker)')}">
        <button type="button" class="btn btn-pri hamoji-add-btn" id="hamoji-add-btn">
          ${tr('Simpan')}
        </button>
      </div>
    </div>
  `;
}

export function bukaPanelHamoji(anchor) {
  bindHamoji();
  openPop(panelHamojiHtml(), anchor);
  if (_wheelOpen) {
    setTimeout(pasangRodaHamoji, 20);
  }
}

export const bukaModalHamoji = bukaPanelHamoji;

/* ── Delegasi Event & Mesin Interaksi Stiker ── */
let _hamojiBound = false;
export function bindHamoji() {
  if (_hamojiBound) return;
  _hamojiBound = true;
  document.addEventListener('click', e => {
    const btn = e.target.closest('#hamoji-btn');
    if (btn) {
      bukaPanelHamoji(btn);
      return;
    }

    const modeBtn = e.target.closest('[data-hamoji-set-mode]');
    if (modeBtn) {
      const mode = modeBtn.dataset.hamojiSetMode;
      setHamojiMode(mode);
      bukaPanelHamoji(document.getElementById('hamoji-btn'));
      return;
    }

    // Ganti Warna dari Swatch Strip
    const colorBtn = e.target.closest('[data-hamoji-set-color]');
    if (colorBtn) {
      const color = colorBtn.dataset.hamojiSetColor;
      terapkanWarnaHamoji(color);
      return;
    }

    // Toggle Roda Warna
    if (e.target.closest('#hamoji-toggle-wheel')) {
      _wheelOpen = !_wheelOpen;
      const box = document.getElementById('hamoji-wheel-box');
      const toggleBtn = document.getElementById('hamoji-toggle-wheel');
      if (box) {
        box.style.display = _wheelOpen ? 'block' : 'none';
        if (_wheelOpen) pasangRodaHamoji();
      }
      if (toggleBtn) toggleBtn.classList.toggle('active', _wheelOpen);
      return;
    }

    // Reset Warna Bawaan
    if (e.target.closest('#hamoji-clear-color')) {
      terapkanWarnaHamoji('');
      bukaPanelHamoji(document.getElementById('hamoji-btn'));
      return;
    }

    // Terapkan Warna dari Kolom Hex
    if (e.target.closest('#hamoji-warna-pakai')) {
      const hexInp = document.getElementById('hamoji-warna-hex');
      const val = hexInp ? hexInp.value : '';
      const c = normalizeWarna(val);
      if (c) {
        terapkanWarnaHamoji(c);
        toast(tr('Warna diterapkan'));
      } else {
        toast(tr('Format warna tidak valid (gunakan #hex / rgb)'));
      }
      return;
    }

    // Buka Studio Gambar Emoji / Stiker Sendiri
    if (e.target.closest('#hamoji-open-studio')) {
      const anchor = document.getElementById('hamoji-btn');
      bukaStudioGambar({
        anchor,
        onKembali: () => bukaPanelHamoji(anchor),
        onSimpan: (item, tempelLangsung) => {
          const daftar = simpanCustomHamoji(item);
          const disimpan = daftar.find(x => x.dataUrl === item.dataUrl) || daftar[0];
          setHamojiMode('sticker');
          _currentCategory = 'custom';
          if (tempelLangsung && disimpan) {
            closeAll();
            tambahStikerHamoji(disimpan.text, '', disimpan.id);
          } else {
            toast(tr('Emoji gambar disimpan ke koleksi!'));
            bukaPanelHamoji(anchor);
          }
        },
      });
      return;
    }

    // Edit Gambar Kustom Milik Pengguna
    const editBtn = e.target.closest('[data-edit-custom]');
    if (editBtn) {
      e.stopPropagation();
      const cid = editBtn.dataset.editCustom;
      const item = muatCustomHamoji().find(x => x.id === cid);
      const anchor = document.getElementById('hamoji-btn');
      if (item) {
        bukaStudioGambar({
          anchor,
          awal: item,
          onKembali: () => bukaPanelHamoji(anchor),
          onSimpan: (baru, tempelLangsung) => {
            const daftar = simpanCustomHamoji(baru);
            const disimpan = daftar.find(x => x.id === baru.id) || daftar[0];
            /* Perbarui juga stiker pada catatan terbuka bila merujuk id yang sama */
            const note = state.notes.find(n => n.id === state.openId);
            if (note && Array.isArray(note.stickers)) {
              let berubah = false;
              note.stickers.forEach(s => {
                if (s.customId === baru.id) { s.imgData = baru.dataUrl; berubah = true; }
              });
              if (berubah) { touch(note); saveSoon(); sinkronkanStikerLayer(note); }
            }
            if (tempelLangsung && disimpan) {
              closeAll();
              tambahStikerHamoji(disimpan.text, '', disimpan.id);
            } else {
              toast(tr('Emoji gambar diperbarui!'));
              bukaPanelHamoji(anchor);
            }
          },
        });
      }
      return;
    }

    // Hapus Item Kustom dari Koleksi
    const delCustomBtn = e.target.closest('[data-del-custom]');
    if (delCustomBtn) {
      e.stopPropagation();
      hapusCustomHamoji(delCustomBtn.dataset.delCustom);
      toast(tr('Dihapus dari koleksi kustom'));
      bukaPanelHamoji(document.getElementById('hamoji-btn'));
      return;
    }

    // Filter Kategori
    const catBtn = e.target.closest('[data-hamoji-cat]');
    if (catBtn) {
      _currentCategory = catBtn.dataset.hamojiCat;
      bukaPanelHamoji(document.getElementById('hamoji-btn'));
      return;
    }

    // Klik Kaomoji -> Sisip Teks atau Buat Stiker
    const itemCard = e.target.closest('[data-hamoji-insert]');
    if (itemCard) {
      const text = itemCard.dataset.hamojiInsert;
      const customId = itemCard.dataset.customId || '';
      const isCustom = itemCard.dataset.isCustom === '1';
      const mode = getHamojiMode();
      closeAll();

      // Custom moji selalu otomatis ditempelkan sebagai stiker stiker transparan (eksklusif mode stiker)
      if (mode === 'sticker' || isCustom) {
        tambahStikerHamoji(text, _currentColor, customId);
        if (isCustom && mode === 'text') {
          toast(tr('Moji kustom ditempelkan sebagai stiker'));
        }
      } else {
        sisipkanHamojiTeks(text, _currentColor);
      }
      return;
    }

    // Simpan Kaomoji Kustom (Otomatis masuk mode stiker)
    if (e.target && e.target.id === 'hamoji-add-btn') {
      const inp = document.getElementById('hamoji-new-in');
      const val = (inp ? inp.value : '').trim();
      if (!val) {
        toast(tr('Masukkan teks kaomoji terlebih dahulu'));
        return;
      }
      simpanCustomHamoji({ text: val, name: 'Kustom' });
      toast(tr('Kaomoji kustom disimpan!'));
      _currentCategory = 'custom';
      bukaPanelHamoji(document.getElementById('hamoji-btn'));
      return;
    }

    // Tombol Ubah Warna Stiker Langsung di Kanvas
    const stkColorBtn = e.target.closest('[data-stk-act="color"]');
    if (stkColorBtn) {
      const stkEl = stkColorBtn.closest('.hamoji-sticker');
      if (stkEl) {
        pilihStiker(stkEl.dataset.stkId);
        bukaPanelHamoji(document.getElementById('hamoji-btn'));
      }
      return;
    }

    // Hapus Stiker
    const delStkBtn = e.target.closest('[data-stk-act="del"]');
    if (delStkBtn) {
      const stkEl = delStkBtn.closest('.hamoji-sticker');
      if (stkEl) {
        const id = stkEl.dataset.stkId;
        hapusStikerHamoji(id);
        toast(tr('Stiker dihapus'));
      }
      return;
    }

    // Pilih / Batalkan Pilihan Stiker
    const stickerEl = e.target.closest('.hamoji-sticker');
    if (stickerEl) {
      pilihStiker(stickerEl.dataset.stkId);
    } else if (!e.target.closest('#hamoji-btn') && !e.target.closest('.hamoji-modal')) {
      batalkanPilihanStiker();
    }
  });

  document.addEventListener('input', e => {
    if (e.target && e.target.id === 'hamoji-search') {
      _searchQuery = e.target.value;
      const wrap = document.querySelector('.hamoji-grid-wrap');
      if (wrap) {
        const list = getFilteredHamojiList(_currentCategory, _searchQuery);
        wrap.innerHTML = list.length === 0 ? `
          <div style="grid-column: 1 / -1; padding: 36px 16px; text-align: center; color: var(--muted); font-size: 13px">
            ${tr('Tidak ada karakter yang cocok.')}
          </div>
        ` : list.map(item => {
          const isWide = item.cat === 'ascii' || (item.text && item.text.length > 13);
          const isCustom = item.cat === 'custom' || item.isCustom || _currentCategory === 'custom';
          const isMilikUser = !!(item.id && (String(item.id).startsWith('custom-') || String(item.id).startsWith('drawn-')));
          const customId = item.id || '';
          const previewHtml = (isCustom || item.html || item.dataUrl)
            ? renderCustomMojiHtml(customId || item.text, item.text, _currentColor, item.dataUrl || '')
            : `<div class="hamoji-item-text" style="${_currentColor ? `color:${esc(_currentColor)};` : ''}">${esc(item.text)}</div>`;

          return `
            <div class="hamoji-card-wrap">
              <button type="button" class="hamoji-item-card ${isWide ? 'is-wide' : ''} ${isCustom ? 'is-custom-stk' : ''}" data-hamoji-insert="${esc(item.text)}" data-custom-id="${esc(customId)}" data-is-custom="${isCustom ? '1' : '0'}" title="${isCustom ? tr('Stiker Gambar Kustom (Klik untuk tempel)') : esc(item.name || '')}">
                <div class="hamoji-item-preview-box">
                  ${previewHtml}
                </div>
                <div class="hamoji-item-name">${esc(item.name || '')}</div>
                ${isCustom ? `<span class="hamoji-stk-badge">${tr('Stiker')}</span>` : ''}
              </button>
              ${isMilikUser ? `
                <div class="hamoji-card-tools">
                  ${item.dataUrl ? `<button type="button" class="hamoji-card-mini" data-edit-custom="${esc(customId)}" title="${tr('Edit gambar')}" aria-label="${tr('Edit gambar')}">✎</button>` : ''}
                  <button type="button" class="hamoji-card-mini is-del" data-del-custom="${esc(customId)}" title="${tr('Hapus dari koleksi')}" aria-label="${tr('Hapus dari koleksi')}"><svg class="ico"><use href="#i-x"/></svg></button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');
      }
    }
  });

  // Pointer drag, resize & rotate
  let _activeDrag = null;

  document.addEventListener('pointerdown', e => {
    const resizeHandle = e.target.closest('[data-stk-act="resize"]');
    const rotHandle = e.target.closest('[data-stk-act="rotate"]');
    const sticker = e.target.closest('.hamoji-sticker');
    if (!sticker) return;

    const id = sticker.dataset.stkId;
    const note = state.notes.find(n => n.id === state.openId);
    if (!note) return;
    const stickerData = (note.stickers || []).find(s => s.id === id);
    if (!stickerData) return;

    pilihStiker(id);

    if (rotHandle) {
      e.preventDefault();
      e.stopPropagation();
      const rect = sticker.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const startAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI);
      _activeDrag = {
        type: 'rotate',
        id,
        el: sticker,
        centerX,
        centerY,
        startAngle,
        origRot: typeof stickerData.rot === 'number' ? stickerData.rot : 0,
      };
      if (rotHandle.setPointerCapture) {
        try { rotHandle.setPointerCapture(e.pointerId); } catch (err) {}
      }
      return;
    }

    if (resizeHandle) {
      e.preventDefault();
      _activeDrag = {
        type: 'resize',
        id,
        el: sticker,
        startX: e.clientX,
        startY: e.clientY,
        origSize: stickerData.size || 24,
      };
      if (resizeHandle.setPointerCapture) {
        try { resizeHandle.setPointerCapture(e.pointerId); } catch (err) {}
      }
      return;
    }

    if (!e.target.closest('.hamoji-stk-del') && !e.target.closest('.hamoji-stk-color-btn') && !rotHandle) {
      _activeDrag = {
        type: 'move',
        id,
        el: sticker,
        startX: e.clientX,
        startY: e.clientY,
        origX: stickerData.x || 0,
        origY: stickerData.y || 0,
      };
      sticker.classList.add('dragging');
      if (sticker.setPointerCapture) {
        try { sticker.setPointerCapture(e.pointerId); } catch (err) {}
      }
    }
  });

  document.addEventListener('pointermove', e => {
    if (!_activeDrag) return;

    if (_activeDrag.type === 'move') {
      const dx = e.clientX - _activeDrag.startX;
      const dy = e.clientY - _activeDrag.startY;
      const newX = Math.max(0, _activeDrag.origX + dx);
      const newY = Math.max(0, _activeDrag.origY + dy);

      _activeDrag.el.style.left = newX + 'px';
      _activeDrag.el.style.top = newY + 'px';
      _activeDrag.currentX = newX;
      _activeDrag.currentY = newY;
    } else if (_activeDrag.type === 'resize') {
      const dx = e.clientX - _activeDrag.startX;
      const dy = e.clientY - _activeDrag.startY;
      const delta = (dx + dy) / 2;
      const newSize = Math.max(16, Math.min(220, Math.round(_activeDrag.origSize + delta * 0.6)));

      _activeDrag.el.style.setProperty('--stk-size', newSize + 'px');
      _activeDrag.currentSize = newSize;
    } else if (_activeDrag.type === 'rotate') {
      const currentAngle = Math.atan2(e.clientY - _activeDrag.centerY, e.clientX - _activeDrag.centerX) * (180 / Math.PI);
      const angleDiff = currentAngle - _activeDrag.startAngle;
      let rawRot = (_activeDrag.origRot + angleDiff) % 360;
      let newRot = Math.round(rawRot);

      // Smart angle snapping for 0°, 90°, 180°, 270°, 360°
      const mod360 = ((newRot % 360) + 360) % 360;
      if (mod360 < 4 || mod360 > 356) newRot = 0;
      else if (Math.abs(mod360 - 90) < 4) newRot = Math.round(newRot / 90) * 90;
      else if (Math.abs(mod360 - 180) < 4) newRot = Math.round(newRot / 180) * 180;
      else if (Math.abs(mod360 - 270) < 4) newRot = Math.round(newRot / 90) * 90;

      _activeDrag.el.style.transform = `rotate(${newRot}deg)`;
      _activeDrag.el.style.setProperty('--stk-rot', `${newRot}deg`);
      _activeDrag.currentRot = newRot;
    }
  });

  const selesaiDrag = () => {
    if (!_activeDrag) return;
    const { id, type, el, currentX, currentY, currentSize, currentRot } = _activeDrag;
    el.classList.remove('dragging');

    const note = state.notes.find(n => n.id === state.openId);
    if (note && Array.isArray(note.stickers)) {
      const target = note.stickers.find(s => s.id === id);
      if (target) {
        if (type === 'move' && currentX !== undefined && currentY !== undefined) {
          target.x = currentX;
          target.y = currentY;
          const jangkar = hitungJangkarStiker({ x: currentX, y: currentY }, ukurBlokEditor());
          if (jangkar) {
            target.anchorBid = jangkar.anchorBid;
            target.anchorDy = jangkar.anchorDy;
            el.setAttribute('data-anchor-bid', jangkar.anchorBid);
          }
        } else if (type === 'resize' && currentSize !== undefined) {
          target.size = currentSize;
        } else if (type === 'rotate' && currentRot !== undefined) {
          target.rot = currentRot;
        }
        touch(note);
        saveSoon();
      }
    }
    _activeDrag = null;
  };

  document.addEventListener('pointerup', selesaiDrag);
  document.addEventListener('pointercancel', selesaiDrag);
}
