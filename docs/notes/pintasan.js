/* Navigasi keyboard penuh & lembar panduan pintasan (Gelombang 6).
   Mendukung produktivitas pengguna keyboard desktop/tablet & aksesibilitas:
   - Alt+↑ / Alt+↓  : pindah blok aktif naik / turun di editor
   - Ctrl/⌘+Shift+D : duplikat blok aktif
   - Ctrl/⌘+Shift+L : kunci ulang catatan terkunci
   - Ctrl/⌘+P       : cetak / ekspor PDF native
   - ↑ / ↓ + Enter  : navigasi baris catatan di daftar & pencarian
   - Ctrl/⌘+/ atau ? : buka panduan pintasan keyboard */

import { cur } from '../core/router.js?v=20261212075124';
import { state } from '../core/store.js?v=20261212075124';
import { esc } from '../core/dom.js?v=20261212075124';
import { t as tr } from '../core/i18n.js?v=20261212075124';
import { toast } from '../core/toast.js?v=20261212075124';
import { docEl, curBlock, caretEnd } from './editor/caret.js?v=20261212075124';
import { renumber } from './editor/blocks.js?v=20261212075124';
import { saveSoon } from './editor/cleanup.js?v=20261212075124';
import { snap } from './editor/history.js?v=20261212075124';
import { modeBacaBerlaku } from './mode-baca.js?v=20261212075124';
import { punyaKunci, terbukaSesi, kunciUlangSekarang } from './kunci.js?v=20261212075124';
import { openPop } from './menus/pop.js?v=20261212075124';
import { sheet } from './sheet.js?v=20261212075124';

export function daftarPintasanKeyboard() {
  return [
    {
      grup: tr('Editor catatan'),
      item: [
        ['Alt + ↑ / ↓', tr('Pindah blok aktif naik / turun')],
        ['Ctrl/⌘ + Shift + D', tr('Duplikat blok aktif')],
        ['Ctrl/⌘ + P', tr('Cetak / ekspor PDF')],
        ['Ctrl/⌘ + Shift + L', tr('Kunci lagi catatan terkunci')],
        ['Ctrl/⌘ + Z / Y', tr('Urungkan / ulangi')],
        ['/', tr('Buka menu sisip blok')],
      ],
    },
    {
      grup: tr('Daftar & navigasi'),
      item: [
        ['Ctrl/⌘ + K', tr('Buka palet perintah')],
        ['↑ / ↓ + Enter', tr('Pindah & buka catatan di daftar / hasil cari')],
        ['Ctrl/⌘ + /', tr('Buka panduan pintasan keyboard')],
        ['Esc', tr('Tutup popup / keluar mode fokus')],
      ],
    },
  ];
}

/** Pindahkan blok aktif 1 posisi ke atas (-1) atau ke bawah (+1). */
export function pindahBlokKeyboard(arah, blokEksplisit = null) {
  const d = docEl();
  if (!d) return false;
  const blok = blokEksplisit || curBlock();
  if (!blok || blok.parentElement !== d) return false;
  if (arah < 0) {
    const prev = blok.previousElementSibling;
    if (!prev) return false;
    snap();
    d.insertBefore(blok, prev);
  } else if (arah > 0) {
    const next = blok.nextElementSibling;
    if (!next) return false;
    snap();
    d.insertBefore(next, blok);
  } else {
    return false;
  }
  renumber();
  saveSoon();
  try { caretEnd(blok); } catch {}
  return true;
}

/** Navigasi panah atas/bawah di daftar catatan (`notes`) atau hasil pencarian (`search`). */
export function navigasiDaftarKeyboard(arah) {
  const wadah = cur === 'search'
    ? document.getElementById('cari-hasil')
    : (cur === 'notes' ? document.getElementById('notes-body') : null);
  if (!wadah) return null;
  const baris = Array.from(wadah.querySelectorAll('.row[data-open]'));
  if (!baris.length) return null;
  const aktif = document.activeElement;
  let idx = baris.indexOf(aktif);
  if (idx < 0) {
    idx = arah > 0 ? 0 : baris.length - 1;
  } else {
    idx = Math.max(0, Math.min(baris.length - 1, idx + (arah > 0 ? 1 : -1)));
  }
  const target = baris[idx];
  if (target && typeof target.focus === 'function') {
    target.focus();
    if (typeof target.scrollIntoView === 'function') {
      try { target.scrollIntoView({ block: 'nearest' }); } catch {}
    }
  }
  return target;
}

export function bukaPanduanPintasan() {
  const isi = daftarPintasanKeyboard().map(g =>
    `<section class="kb-help-sec"><div class="kb-help-h">${esc(g.grup)}</div>` +
    g.item.map(([k, ket]) =>
      `<div class="kb-help-row"><kbd class="kb-key">${esc(k)}</kbd><span>${esc(ket)}</span></div>`
    ).join('') + `</section>`
  ).join('');
  openPop(sheet({
    ikon: 'i-cmd',
    judul: tr('Pintasan keyboard'),
    catatan: esc(tr('Navigasi cepat editor dan daftar catatan')),
    isi,
    kelas: 'kb-help-sheet',
  }));
}

let _terpasang = false;

export function bindPintasanKeyboard() {
  if (_terpasang) return;
  _terpasang = true;

  document.addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey;
    const t = e.target;
    const diInput = !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'));
    const diEditor = !!(t && t.closest && t.closest('.ed-doc'));

    /* Ctrl/⌘ + / atau '?' di luar kolom teks → panduan pintasan */
    if ((mod && e.key === '/') || (!mod && !e.altKey && e.key === '?' && !diInput && !diEditor)) {
      e.preventDefault();
      bukaPanduanPintasan();
      return;
    }

    if (cur === 'editor') {
      /* Alt + ArrowUp / ArrowDown: pindah blok aktif */
      if (e.altKey && !mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !modeBacaBerlaku()) {
        if (pindahBlokKeyboard(e.key === 'ArrowUp' ? -1 : 1)) {
          e.preventDefault();
          return;
        }
      }
      /* Ctrl/⌘ + Shift + D: duplikat blok aktif */
      if (mod && e.shiftKey && (e.key === 'D' || e.key === 'd') && !modeBacaBerlaku()) {
        const blk = curBlock();
        if (blk) {
          e.preventDefault();
          import('./editor/blok-generasi-baru.js?v=20261212075124')
            .then(m => m.duplikatBlok && m.duplikatBlok(blk))
            .catch(() => {});
          return;
        }
      }
      /* Ctrl/⌘ + Shift + L: kunci ulang catatan terkunci */
      if (mod && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        const n = state.notes.find(x => x.id === state.openId);
        if (n && punyaKunci(n) && terbukaSesi(n.id)) {
          e.preventDefault();
          kunciUlangSekarang();
          return;
        }
      }
      /* Ctrl/⌘ + P: cetak / PDF native */
      if (mod && !e.shiftKey && !e.altKey && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        const n = state.notes.find(x => x.id === state.openId);
        const judul = (n && n.title && String(n.title).trim()) || tr('Catatan Hara');
        import('../core/android-bridge.js?v=20261212075124')
          .then(m => m.eksporPdfNative(judul))
          .catch(() => { toast(tr('Gagal membuka cetak PDF')); });
        return;
      }
    }

    /* Daftar catatan & Pencarian: navigasi panah atas/bawah */
    if ((cur === 'notes' || cur === 'search') && !mod && !e.altKey) {
      if (e.key === 'ArrowDown' && (!diInput || (t && (t.id === 'notes-q' || t.id === 'cari-in')))) {
        const target = navigasiDaftarKeyboard(1);
        if (target) { e.preventDefault(); return; }
      }
      if (e.key === 'ArrowUp' && !diInput) {
        const target = navigasiDaftarKeyboard(-1);
        if (target) { e.preventDefault(); return; }
      }
    }
  });
}
