/* Seret blok dengan gagang (pegangan) di sisi kiri blok.

   Blok editor hidup langsung di DOM (contenteditable) — memindahkan blok
   cukup memindahkan elemennya, isi ikut terbawa. Pointer Events dipakai
   (bukan HTML5 DnD) supaya aman untuk sentuh dan tidak mengganggu
   seleksi teks. Gelombang 5 menambahkan garis indikator jatuh (.drag-line),
   auto-scroll di tepi layar untuk catatan panjang, dan haptik ringan. */

import { renumber } from './editor/blocks.js?v=20261211161658';
import { saveSoon } from './editor/cleanup.js?v=20261211161658';
import { bacaGulir, aturGulir } from '../core/scroll.js?v=20261211161658';

let aktif = null;
let garisJatuh = null;

/** Pemicu umpan balik haptik singkat di perangkat yang mendukung. */
export function getarHaptik(ms = 10) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
      return true;
    }
  } catch {}
  return false;
}

/** Fungsi murni: tentukan target terdekat & posisi (sebelum/sesudah) dari daftar { id, top, height }. */
export function hitungTargetJatuh(daftar, y) {
  if (!Array.isArray(daftar) || !daftar.length) return null;
  let terdekat = daftar[0];
  let jarak = Infinity;
  for (const item of daftar) {
    const pusat = item.top + item.height / 2;
    const d = Math.abs(pusat - y);
    if (d < jarak) { jarak = d; terdekat = item; }
  }
  const pusatT = terdekat.top + terdekat.height / 2;
  const sebelum = y < pusatT;
  const garisY = sebelum ? terdekat.top : (terdekat.top + terdekat.height);
  return { target: terdekat, sebelum, garisY };
}

function pastikanGarisJatuh(editor) {
  if (garisJatuh && garisJatuh.parentElement === editor) return garisJatuh;
  hapusGarisJatuh();
  const el = document.createElement('div');
  el.className = 'drag-line';
  el.setAttribute('data-drag-line', '');
  el.setAttribute('aria-hidden', 'true');
  editor.appendChild(el);
  garisJatuh = el;
  return el;
}

function hapusGarisJatuh() {
  if (garisJatuh && garisJatuh.parentElement) garisJatuh.remove();
  garisJatuh = null;
}

export function pasangSeret(elEditor) {
  if (!elEditor || elEditor._dragTerpasang) return;
  elEditor._dragTerpasang = true;

  elEditor.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;   /* kiri saja */
    const pegangan = e.target.closest ? e.target.closest('.blk-h') : null;
    if (!pegangan) return;
    const blok = pegangan.parentElement;
    /* gagang harus anak langsung sebuah blok yang merupakan anak editor */
    if (!blok || blok.parentElement !== elEditor) return;
    e.preventDefault();
    e.stopPropagation();
    mulai(e, blok);
  });
}

function blokSaudara(editor) {
  const daftar = [];
  for (const c of editor.children) {
    if (!c.classList || c.classList.contains('b-div') || c.hasAttribute('data-drag-line')) continue;
    daftar.push(c);
  }
  return daftar;
}

function mulai(e, blok) {
  aktif = { blok, y0: e.clientY, bergerak: false };
  document.body.classList.add('drag-blk');
  window.addEventListener('pointermove', gerak);
  window.addEventListener('pointerup', lepas);
  window.addEventListener('pointercancel', lepas);
}

function autoGulirTepi(clientY) {
  const vh = (typeof window !== 'undefined' && window.innerHeight) || 0;
  if (!vh) return;
  const ZONA = 72;
  if (clientY < ZONA) {
    const delta = Math.round(((ZONA - clientY) / ZONA) * 18);
    aturGulir(Math.max(0, bacaGulir() - delta));
  } else if (clientY > vh - ZONA) {
    const delta = Math.round(((clientY - (vh - ZONA)) / ZONA) * 18);
    aturGulir(bacaGulir() + delta);
  }
}

function gerak(e) {
  if (!aktif) return;
  if (!aktif.bergerak) {
    if (Math.abs(e.clientY - aktif.y0) < 4) return;   /* belum seret */
    aktif.bergerak = true;
    aktif.blok.classList.add('drag-src');
    getarHaptik(12);
  }
  autoGulirTepi(e.clientY);
  const editor = aktif.blok.parentElement;
  if (!editor) return;
  const er = editor.getBoundingClientRect();
  const y = e.clientY - er.top + (editor.scrollTop || 0);
  pindah(editor, y);
}

/* sisipkan blok yang diseret sebelum/sesudah blok yang pusatnya paling
   dekat dengan garis pointer, sambil menampilkan garis indikator jatuh */
function pindah(editor, y) {
  const blok = aktif.blok;
  const lain = blokSaudara(editor).filter(c => c !== blok);
  if (!lain.length) return;

  const er = editor.getBoundingClientRect();
  const daftar = lain.map(el => {
    const r = el.getBoundingClientRect();
    return { el, top: r.top - er.top + (editor.scrollTop || 0), height: r.height || 24 };
  });
  const res = hitungTargetJatuh(daftar, y);
  if (!res) return;

  const garis = pastikanGarisJatuh(editor);
  garis.style.top = `${Math.max(0, Math.round(res.garisY))}px`;

  const terdekat = res.target.el;
  let pindahDom = false;
  if (res.sebelum) {
    if (terdekat.previousElementSibling !== blok) {
      editor.insertBefore(blok, terdekat);
      pindahDom = true;
    }
  } else {
    if (terdekat.nextElementSibling !== blok) {
      const sesudah = terdekat.nextElementSibling;
      if (sesudah) editor.insertBefore(blok, sesudah);
      else editor.appendChild(blok);
      pindahDom = true;
    }
  }
  if (pindahDom) getarHaptik(6);
}

function lepas() {
  if (!aktif) return;
  const blok = aktif.blok;
  const bergerak = aktif.bergerak;
  aktif = null;
  hapusGarisJatuh();
  document.body.classList.remove('drag-blk');
  window.removeEventListener('pointermove', gerak);
  window.removeEventListener('pointerup', lepas);
  window.removeEventListener('pointercancel', lepas);
  blok.classList.remove('drag-src');
  if (bergerak) {
    renumber();
    saveSoon();
  }
}
