/* Akses clipboard & integrasi Papan Klip dengan modul lain Hara. */

import { toast } from '../core/toast.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261216024527';

export function punyaClipboardNative() {
  return typeof window !== 'undefined' && !!window.HaraNative &&
    (typeof window.HaraNative.readClipboardText === 'function' || typeof window.HaraNative.writeClipboardText === 'function');
}

export function dukungBacaClipboard() {
  if (typeof window !== 'undefined' && window.HaraNative && typeof window.HaraNative.readClipboardText === 'function') return true;
  return typeof navigator !== 'undefined' && !!navigator.clipboard && typeof navigator.clipboard.readText === 'function';
}

/** Baca clipboard secara eksplisit. Android bridge dipakai bila tersedia. */
export async function bacaClipboardTeks() {
  if (typeof window !== 'undefined' && window.HaraNative && typeof window.HaraNative.readClipboardText === 'function') {
    try {
      const t = window.HaraNative.readClipboardText();
      return typeof t === 'string' ? t : '';
    } catch { /* lanjut ke API web */ }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
    return await navigator.clipboard.readText();
  }
  throw new Error(tr('Browser ini tidak mengizinkan membaca clipboard. Tempel teks secara manual.'));
}

function fallbackSalin(teks) {
  if (typeof document === 'undefined') return false;
  const ta = document.createElement('textarea');
  ta.value = teks;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  ta.style.pointerEvents = 'none';
  document.body.appendChild(ta);
  const aktif = document.activeElement;
  ta.select();
  ta.setSelectionRange(0, ta.value.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  try { if (aktif && aktif.focus) aktif.focus({ preventScroll: true }); } catch { /* abaikan */ }
  return ok;
}

/** Salin teks ke clipboard sistem. Mengembalikan true/false, tidak melempar. */
export async function tulisClipboardTeks(teks) {
  const s = String(teks ?? '');
  if (typeof window !== 'undefined' && window.HaraNative && typeof window.HaraNative.writeClipboardText === 'function') {
    try {
      const r = window.HaraNative.writeClipboardText(s);
      if (r !== false) return true;
    } catch { /* lanjut ke API web */ }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try { await navigator.clipboard.writeText(s); return true; } catch { /* fallback */ }
  }
  return fallbackSalin(s);
}

function blokDariKlip(item) {
  const isi = String(item.konten || '');
  if (item.tipe === 'url') {
    return [makeBlock({
      type: 'bookmark',
      content: '',
      meta: { url: isi.trim(), title: item.judul || isi.trim(), desc: item.ringkasan || '' },
    })];
  }
  const html = isi.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
  if (item.tipe === 'kode' || item.tipe === 'json') return [makeBlock({ type: 'code', content: html })];
  return [makeBlock({ type: 'paragraph', content: html })];
}

/**
 * Integrasi eksplisit: buat catatan / tugas / bookmark dari item klip.
 * Tidak mengubah item asli.
 */
export function integrasikanKeCatatan(item, jenis = 'catatan') {
  if (!item || !item.konten) return null;
  let blocks;
  let title = item.judul || tr('Dari Papan Klip');
  if (jenis === 'tugas') {
    title = tr('Tugas dari Papan Klip');
    blocks = [makeBlock({ type: 'todo', content: String(item.konten).replace(/\n+/g, ' ').slice(0, 1000), meta: { checked: false } })];
  } else if (jenis === 'bookmark') {
    let url = '';
    try {
      const u = new URL(String(item.konten || '').trim());
      if (u.protocol === 'http:' || u.protocol === 'https:') url = u.href;
    } catch { /* bukan URL */ }
    if (!url) throw new Error(tr('Hanya klip URL http(s) yang dapat dijadikan bookmark.'));
    title = item.judul || url;
    blocks = [makeBlock({ type: 'bookmark', content: '', meta: { url, title: item.judul || url, desc: item.ringkasan || '' } })];
  } else {
    blocks = blokDariKlip(item);
  }
  const n = makeNote({ title, blocks, tags: ['papan-klip'] });
  state.seq++;
  state.notes.unshift(n);
  state.openId = n.id;
  save();
  toast(jenis === 'tugas' ? tr('Tugas dibuat dari klip') : tr('Catatan dibuat dari klip'));
  return n;
}

export async function kirimKlipKeAsisten(item) {
  if (!item || !item.konten) return false;
  try {
    const m = await import('../asisten/overlay-cepat.js?v=20261216024527');
    if (typeof m.bukaAsistenCepat === 'function') {
      m.bukaAsistenCepat({ promptAwal: item.konten, kirimOtomatis: false });
      return true;
    }
  } catch { /* fallback buka layar asisten */ }
  try { go('asisten'); } catch { /* router belum siap */ }
  return false;
}

export async function bagikanKlip(item) {
  if (!item) return false;
  const teks = item.konten || '';
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try { await navigator.share({ title: item.judul || 'Hara', text: teks }); return true; }
    catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  const ok = await tulisClipboardTeks(teks);
  toast(ok ? tr('Teks disalin — siap dibagikan') : tr('Berbagi tidak tersedia'));
  return ok;
}

/** Buka item sebagai catatan baru lalu tampilkan editor. */
export function bukaSebagaiCatatan(item) {
  const n = integrasikanKeCatatan(item, 'catatan');
  if (n) { try { go('editor'); } catch { /* headless */ } }
  return n;
}