/**
 * Asisten Hara Fase 7.2 — Lampirkan Gambar / Dokumen & Baca Teks OCR Offline
 *
 * Memanfaatkan mesin Tesseract lokal di `docs/notes/ocr/mesin.js` + perapian
 * `docs/notes/ocr/praolah-pro.js` agar 100% offline, privat, & tanpa server luar.
 */

import { t as tr } from '../core/i18n.js?v=20261215140721';
import { rapikanHasilOcrPro } from '../notes/ocr/praolah-pro.js?v=20261215140721';

export const MAKS_UKURAN_GAMBAR_OCR = 15 * 1024 * 1024; // 15 MB
const MAKS_KARAKTER_PROMPT_OCR = 3200;

export function validasiBerkasGambarOcr(berkas) {
  if (!berkas) return { ok: false, galat: tr('Tidak ada berkas gambar dipilih') };
  const tipe = String(berkas.type || '').toLowerCase();
  const nama = String(berkas.name || 'gambar.png');
  const okTipe = tipe.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif)$/i.test(nama);
  if (!okTipe) return { ok: false, galat: tr('Format berkas harus berupa gambar (PNG, JPG, WebP)') };
  if (Number(berkas.size) > MAKS_UKURAN_GAMBAR_OCR) {
    return { ok: false, galat: tr('Ukuran gambar terlalu besar (maks 15 MB)') };
  }
  return { ok: true, nama };
}

function bacaDataUrl(berkas) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') { resolve(''); return; }
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('gagal membaca gambar'));
    fr.readAsDataURL(berkas);
  });
}

function muatGambar(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('gagal memuat gambar'));
    img.src = src;
  });
}

/**
 * Ekstrak teks dari berkas gambar secara offline.
 * `mesinOcr` opsional untuk pengujian deterministik atau fallback kustom.
 */
export async function ekstrakTeksGambarOffline(berkas, { onProgres = null, mesinOcr = null } = {}) {
  const cek = validasiBerkasGambarOcr(berkas);
  if (!cek.ok) return { ok: false, galat: cek.galat, teks: '', jumlahKata: 0, namaBerkas: '' };

  let pratinjauUrl = '';
  try { pratinjauUrl = await bacaDataUrl(berkas); } catch {}

  try {
    let teksMentah = '';
    if (typeof mesinOcr === 'function') {
      teksMentah = String(await mesinOcr(berkas, onProgres) || '');
    } else {
      const { kenali, kanvasOcr } = await import('../notes/ocr/mesin.js?v=20261215140721');
      if (!pratinjauUrl) throw new Error(tr('Pratinjau gambar tidak tersedia'));
      const img = await muatGambar(pratinjauUrl);
      const kanvas = kanvasOcr(img, img.naturalWidth || img.width || 800, img.naturalHeight || img.height || 600);
      const res = await kenali(kanvas, p => onProgres?.(p));
      teksMentah = String(res?.data?.text || res?.text || '');
    }
    const teksRapi = rapikanHasilOcrPro(teksMentah).trim().slice(0, MAKS_KARAKTER_PROMPT_OCR);
    const jumlahKata = teksRapi ? teksRapi.split(/\s+/).filter(Boolean).length : 0;
    return {
      ok: true,
      namaBerkas: cek.nama,
      teks: teksRapi,
      jumlahKata,
      pratinjauUrl,
      galat: '',
    };
  } catch (err) {
    return {
      ok: false,
      namaBerkas: cek.nama,
      teks: '',
      jumlahKata: 0,
      pratinjauUrl,
      galat: String(err?.message || tr('Gagal membaca teks dari gambar')),
    };
  }
}

/**
 * Susun pesan siap kirim ke Asisten dari hasil OCR gambar.
 * mode: 'diskusi' | 'catatan' | 'tugas'
 */
export function susunPromptDariOcr(hasilOcr, { instruksi = '', mode = 'diskusi' } = {}) {
  const teks = String(hasilOcr?.teks || '').trim();
  const nama = String(hasilOcr?.namaBerkas || 'gambar').trim();
  const tambahan = String(instruksi || '').trim();
  const awalan = mode === 'catatan'
    ? tr('Rapikan hasil bacaan gambar "{nama}" ini menjadi catatan terstruktur berpoin dengan judul jelas:').replace('{nama}', nama)
    : mode === 'tugas'
      ? tr('Ekstrak daftar tugas (- [ ]) yang dapat langsung dikerjakan dari gambar "{nama}" ini:').replace('{nama}', nama)
      : tambahan || tr('Bantu jelaskan & rangkum isi teks dari gambar "{nama}" ini:').replace('{nama}', nama);
  if (!teks) return `${awalan}\n\n(${tr('Tidak ada teks yang terdeteksi pada gambar')})`;
  return `${awalan}\n\n---\n${teks}\n---`;
}
