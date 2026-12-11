/* Jembatan ringan Hamoji (Gelombang 2):
   Memisahkan lapisan startup (~60 LOC) dari pustaka stiker & studio gambar penuh
   (hamoji.js + hamoji-gambar.js, ~1.900 LOC).
   - Catatan tanpa stiker tidak memuat hamoji.js sama sekali saat dibuka.
   - Catatan ber-stiker atau ketukan pada #hamoji-btn memuat hamoji.js on-demand,
     memasang bindHamoji() sekali, dan langsung merender stiker / membuka panel. */

const STORAGE_CUSTOM_KEY = 'hara.hamoji.custom';

let _mod = null;
let _loading = null;
let _ringanBound = false;

export function muatCustomHamoji() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function setDaftarCustomHamoji(daftarBaru, gabung = false) {
  try {
    if (!Array.isArray(daftarBaru)) return;
    if (!gabung) {
      localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(daftarBaru));
      return;
    }
    const lama = muatCustomHamoji();
    const map = new Map(lama.map(x => [x.id, x]));
    for (const it of daftarBaru) {
      if (it && it.id) map.set(it.id, it);
    }
    localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify([...map.values()]));
  } catch (e) {}
}

export async function muatHamojiPenuh() {
  if (_mod) return _mod;
  if (!_loading) {
    _loading = import('./hamoji.js?v=20261211130550').then(m => {
      _mod = m;
      if (typeof m.bindHamoji === 'function') m.bindHamoji();
      return m;
    }).catch(err => {
      _loading = null;
      throw err;
    });
  }
  return _loading;
}

/**
 * Render HTML lapisan stiker catatan:
 * - Kosong jika catatan tidak punya stiker (0 biaya, tidak memuat hamoji.js).
 * - Jika hamoji.js sudah termuat, langsung delegasi sinkron ke renderStickersHtml.
 * - Jika catatan punya stiker tapi hamoji.js belum dimuat, kembalikan placeholder
 *   dan segera hidrasi lapisan #hamoji-stickers-layer begitu modul selesai dimuat.
 */
export function renderStickersRinganHtml(stickers) {
  if (!Array.isArray(stickers) || stickers.length === 0) return '';
  if (_mod && typeof _mod.renderStickersHtml === 'function') {
    return _mod.renderStickersHtml(stickers);
  }
  const snap = stickers.slice();
  muatHamojiPenuh().then(m => {
    const layer = document.getElementById('hamoji-stickers-layer');
    if (layer && typeof m.renderStickersHtml === 'function') {
      layer.innerHTML = m.renderStickersHtml(snap);
    }
  }).catch(() => {});
  return '';
}

/** Pasang delegasi klik ringan untuk tombol #hamoji-btn (sekali seumur hidup). */
export function bindHamojiRingan() {
  if (_ringanBound) return;
  _ringanBound = true;
  document.addEventListener('click', e => {
    if (_mod) return; // bindHamoji() penuh sudah mengambil alih
    const btn = e.target && e.target.closest ? e.target.closest('#hamoji-btn') : null;
    if (!btn) return;
    e.preventDefault();
    muatHamojiPenuh().then(m => {
      if (typeof m.bukaPanelHamoji === 'function') m.bukaPanelHamoji(btn);
    }).catch(() => {});
  });
}
