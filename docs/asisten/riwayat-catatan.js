/* Riwayat Perubahan Catatan (Tahap 22.3): perekam diff RAM-only per catatan.
   - Setiap mutasi nyata yang tercatat (buat/edit/tambah isi/hapus via tools,
     edit presisi) menyimpan digest baris −/+ dari bedaBlok — tanpa pernah
     menyimpan salinan penuh isi catatan.
   - RAM-only seperti stack undo: restart menghapusnya, dan jawaban chat
     selalu menyebut "sesi ini" dengan jujur. Plafon 10 entri/catatan,
     120 global (terlama dibuang).
   - Perubahan tanpa beda (no-op) tidak terekam. */

import { bedaBlok } from './diff-catatan.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';

export const MAKS_RIWAYAT_PER_CATATAN = 10;
export const MAKS_RIWAYAT_GLOBAL = 120;
const MAKS_BARIS_PER_ENTRI = 40;
const MAKS_KARAKTER_BARIS = 100;

const penyimpanan = new Map(); /* noteId -> entri[] terbaru lebih dulu */

const TANDA_KIRI = {
  bullet: '• ',
  heading: '§ ',
  callout: '◇ ',
  'ordered-list': '1. ',
};

function teksBlok(b) {
  let pref = '';
  if (b.type === 'todo') pref = b.meta?.checked ? '☑ ' : '☐ ';
  else if (b.type === 'toggle') pref = b.meta?.open === false ? '▸ ' : '▾ ';
  else pref = TANDA_KIRI[b.type] || '';
  return pref + plainText({ blocks: [b] });
}

function potongBaris(s) {
  const teks = String(s || '').replace(/\s+/g, ' ').trim();
  return teks.length > MAKS_KARAKTER_BARIS ? `${teks.slice(0, MAKS_KARAKTER_BARIS - 1)}…` : teks;
}

/* Digest teks dari bedaBlok: baris "- lama" / "+ baru" berurutan posisi. */
export function buatBarisBeda(sebelum = [], sesudah = []) {
  const beda = bedaBlok(sebelum || [], sesudah || []);
  const baris = [];
  for (const { a, b } of beda) {
    if (a) baris.push(`- ${potongBaris(teksBlok(a))}`);
    if (b) baris.push(`+ ${potongBaris(teksBlok(b))}`);
  }
  return baris;
}

/* 22.5: perubahan judul adalah perubahan nyata tanpa beda blok — satu baris
   digest eksplisit agar riwayat tidak berdusta dengan diam. */
export function barisPerubahanJudul(lama = '', baru = '') {
  const a = String(lama || ''), b = String(baru || '');
  if (!a || !b || a === b) return [];
  return [`~ Judul: ${potongBaris(a)} → ${potongBaris(b)}`];
}

function totalEntri() {
  let total = 0;
  for (const arr of penyimpanan.values()) total += arr.length;
  return total;
}

function pangkasGlobal() {
  while (totalEntri() > MAKS_RIWAYAT_GLOBAL) {
    let tertuaId = null;
    let tertuaWaktu = Infinity;
    for (const [id, arr] of penyimpanan) {
      const terakhir = arr[arr.length - 1];
      if (terakhir && terakhir.waktu < tertuaWaktu) {
        tertuaWaktu = terakhir.waktu;
        tertuaId = id;
      }
    }
    if (!tertuaId) break;
    const arr = penyimpanan.get(tertuaId);
    arr.pop();
    if (!arr.length) penyimpanan.delete(tertuaId);
  }
}

/* Catat satu perubahan. Mengembalikan entri, atau null bila tak ada beda. */
export function catatRiwayatCatatan({ noteId = '', judul = '', label = '' } = {}, sebelum = [], sesudah = [], barisEkstra = []) {
  if (!noteId) return null;
  const baris = [...barisEkstra, ...buatBarisBeda(sebelum, sesudah)];
  if (!baris.length) return null;
  const entri = {
    noteId: String(noteId),
    judul: String(judul || ''),
    label: String(label || ''),
    waktu: Date.now(),
    baris: baris.slice(0, MAKS_BARIS_PER_ENTRI),
  };
  const id = entri.noteId;
  const arr = penyimpanan.get(id) || [];
  arr.unshift(entri);
  penyimpanan.set(id, arr.slice(0, MAKS_RIWAYAT_PER_CATATAN));
  pangkasGlobal();
  return { ...entri, baris: [...entri.baris] };
}

export function riwayatCatatan(noteId, batas = 5) {
  return (penyimpanan.get(String(noteId || '')) || [])
    .slice(0, batas)
    .map(e => ({ ...e, baris: [...e.baris] }));
}

export function resetRiwayatCatatanUntukUji() {
  penyimpanan.clear();
}
