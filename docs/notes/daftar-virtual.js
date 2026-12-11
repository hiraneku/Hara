/* Virtualisasi jendela (Windowed Virtualization) untuk daftar catatan besar.
   Gelombang 2 — aktif otomatis saat baris mode Daftar melebihi AMBANG_VIRTUAL
   (120 baris) sehingga:
   - Daftar kecil & menengah (40 / 80 / 120 baris, termasuk kontrak P3a–P3h)
     tetap dirender penuh dengan bantuan CSS content-visibility: auto.
   - Daftar besar (150 – 5.000+ catatan) hanya mempertahankan ~40–55 node DOM
     di sekitar viewport, menjaga memori rendah dan gulir tetap 60fps di Android. */

import { rowFor } from './views/row.js?v=20261211132645';
import { pasangThumbDaftar } from './editor/image.js?v=20261211132645';

export const AMBANG_VIRTUAL = 120;
const TINGGI_BAWAAN = 76;
const OVERSCAN = 14;
const JENDELA_MIN = 28;

let _state = null;   /* { items, geser, opsi, start, end, tinggiBaris } */
let _wrapEl = null;
let _onScroll = null;
let _rafId = 0;

/** Hitung jendela indeks [start, end) berdasarkan posisi gulir sekarang. */
export function hitungJendelaVirtual(total, scrollTop, offsetKartu, tinggiViewport, tinggiBaris = TINGGI_BAWAAN) {
  const h = Math.max(48, tinggiBaris || TINGGI_BAWAAN);
  const vp = Math.max(480, tinggiViewport || 760);
  const relTop = Math.max(0, (scrollTop || 0) - Math.max(0, offsetKartu || 0));
  const terlihatAwal = Math.floor(relTop / h);
  const jumlahTerlihat = Math.max(JENDELA_MIN, Math.ceil(vp / h) + 2);
  const start = Math.max(0, terlihatAwal - OVERSCAN);
  const end = Math.min(total, terlihatAwal + jumlahTerlihat + OVERSCAN);
  return { start, end, padAtas: start * h, padBawah: Math.max(0, (total - end) * h) };
}

/**
 * Bangun HTML awal kartu virtual & simpan sumber data di memori.
 * Dipanggil oleh views/list.js hanya bila `items.length > AMBANG_VIRTUAL`.
 */
export function renderKartuVirtualHtml(items, geser, opsi) {
  const wrap = typeof document !== 'undefined' ? document.getElementById('wrap') : null;
  const scrollTop = wrap ? wrap.scrollTop : 0;
  const vp = (wrap && wrap.clientHeight) || (typeof window !== 'undefined' ? window.innerHeight : 760) || 760;
  const tinggiBaris = (_state && _state.tinggiBaris) || TINGGI_BAWAAN;
  const { start, end, padAtas, padBawah } = hitungJendelaVirtual(items.length, scrollTop, 0, vp, tinggiBaris);

  _state = { items, geser, opsi, start, end, tinggiBaris };
  const sliceHtml = items.slice(start, end).map(n => rowFor(n, geser, opsi)).join('');
  return `<div class="card card-virt" data-virt-daftar data-virt-total="${items.length}" data-virt-start="${start}" data-virt-end="${end}">
    <div class="virt-sp-top" style="height:${padAtas}px" aria-hidden="true"></div>
    <div class="virt-items">${sliceHtml}</div>
    <div class="virt-sp-bot" style="height:${padBawah}px" aria-hidden="true"></div>
  </div>`;
}

/** Perbarui potongan baris di DOM bila viewport berpindah melewati batas jendela. */
export function perbaruiJendelaVirtual(paksa = false) {
  if (!_state) return false;
  const card = document.querySelector('[data-virt-daftar]');
  if (!card) { lepaskanDaftarVirtual(); return false; }

  const wrap = document.getElementById('wrap');
  const scrollTop = wrap ? wrap.scrollTop : 0;
  const vp = (wrap && wrap.clientHeight) || (typeof window !== 'undefined' ? window.innerHeight : 760) || 760;

  /* Ukur tinggi nyata baris pertama bila tersedia di peramban (non-0 di luar jsdom) */
  const firstRow = card.querySelector('.virt-items > .srow');
  if (firstRow) {
    const rectH = firstRow.getBoundingClientRect ? firstRow.getBoundingClientRect().height : 0;
    if (rectH >= 48 && rectH <= 220) _state.tinggiBaris = Math.round(rectH);
  }

  let offsetKartu = 0;
  if (wrap && card.offsetTop) offsetKartu = card.offsetTop;

  const { start, end, padAtas, padBawah } = hitungJendelaVirtual(
    _state.items.length, scrollTop, offsetKartu, vp, _state.tinggiBaris
  );
  if (!paksa && start === _state.start && end === _state.end) return false;

  _state.start = start;
  _state.end = end;
  card.dataset.virtStart = String(start);
  card.dataset.virtEnd = String(end);

  const topSp = card.querySelector('.virt-sp-top');
  const botSp = card.querySelector('.virt-sp-bot');
  const itemsEl = card.querySelector('.virt-items');
  if (topSp) topSp.style.height = `${padAtas}px`;
  if (botSp) botSp.style.height = `${padBawah}px`;
  if (itemsEl) {
    itemsEl.innerHTML = _state.items.slice(start, end).map(n => rowFor(n, _state.geser, _state.opsi)).join('');
    pasangThumbDaftar(itemsEl);
    document.dispatchEvent(new CustomEvent('hara:virt-render'));
  }
  return true;
}

/** Lepas listener scroll & bersihkan state virtualisasi. */
export function lepaskanDaftarVirtual() {
  if (_rafId && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(_rafId);
    _rafId = 0;
  }
  if (_wrapEl && _onScroll) {
    _wrapEl.removeEventListener('scroll', _onScroll);
  }
  _wrapEl = null;
  _onScroll = null;
  _state = null;
}

/** Pasang listener gulir pasif ke #wrap bila daftar virtual sedang tampil. */
export function pasangDaftarVirtual() {
  const card = document.querySelector('[data-virt-daftar]');
  if (!card || !_state) {
    if (_wrapEl && _onScroll) {
      _wrapEl.removeEventListener('scroll', _onScroll);
      _wrapEl = null;
      _onScroll = null;
    }
    return;
  }
  const wrap = document.getElementById('wrap');
  if (!wrap) return;
  if (_wrapEl === wrap && _onScroll) return;

  if (_wrapEl && _onScroll) _wrapEl.removeEventListener('scroll', _onScroll);
  _wrapEl = wrap;
  _onScroll = () => {
    if (_rafId) return;
    if (typeof requestAnimationFrame === 'function') {
      _rafId = requestAnimationFrame(() => {
        _rafId = 0;
        perbaruiJendelaVirtual(false);
      });
    } else {
      perbaruiJendelaVirtual(false);
    }
  };
  wrap.addEventListener('scroll', _onScroll, { passive: true });
}
