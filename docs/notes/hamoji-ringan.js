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
    _loading = import('./hamoji.js?v=20261211161658').then(m => {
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

/** Hitung jangkar blok `data-bid` terdekat untuk posisi stiker `{ x, y }` (fungsi murni).
    `daftarBlok` = array `[{ bid, top }]` berurutan dari atas ke bawah. */
export function hitungJangkarStiker(pos, daftarBlok) {
  if (!pos || !Array.isArray(daftarBlok) || !daftarBlok.length) return null;
  const y = Number(pos.y) || 0;
  let pilih = daftarBlok[0];
  let jarakMin = Math.abs(y - (pilih.top || 0));
  for (const b of daftarBlok) {
    if (!b || !b.bid) continue;
    const top = Number(b.top) || 0;
    /* Prioritaskan blok terakhir yang berada di atas atau tepat sejajar stiker */
    if (top <= y) {
      pilih = b;
      jarakMin = y - top;
    } else if (pilih === daftarBlok[0] && (top - y) < jarakMin) {
      pilih = b;
      jarakMin = top - y;
    }
  }
  if (!pilih || !pilih.bid) return null;
  return {
    anchorBid: String(pilih.bid),
    anchorDy: Math.round(y - (Number(pilih.top) || 0)),
  };
}

/** Hitung posisi `top` stiker dari jangkar `anchorBid` + `anchorDy` pada tata letak blok saat ini (fungsi murni). */
export function hitungPosisiStikerTerjangkar(stiker, daftarBlok) {
  const yFallback = Math.max(0, Number(stiker && stiker.y) || 0);
  if (!stiker || !stiker.anchorBid || !Array.isArray(daftarBlok) || !daftarBlok.length) {
    return yFallback;
  }
  const blok = daftarBlok.find(b => b && b.bid === stiker.anchorBid);
  if (!blok) return yFallback;
  const dy = Number.isFinite(stiker.anchorDy) ? stiker.anchorDy : 0;
  return Math.max(0, Math.round((Number(blok.top) || 0) + dy));
}

/** Baca daftar posisi vertikal blok `.ed-doc > [data-bid]` relatif terhadap `.ed`. */
export function ukurBlokEditor() {
  const ed = document.querySelector('.ed');
  const doc = document.getElementById('doc') || document.querySelector('.ed-doc');
  if (!ed || !doc) return [];
  const baseTop = doc.offsetTop || 0;
  return Array.from(doc.querySelectorAll(':scope > [data-bid]')).map(el => ({
    bid: el.getAttribute('data-bid'),
    top: baseTop + (el.offsetTop || 0),
  })).filter(b => !!b.bid);
}

/** Selaraskan posisi `top` seluruh stiker terjangkar di `#hamoji-stickers-layer` dengan letak blok saat ini. */
export function selaraskanPosisiStiker(stickers) {
  const layer = document.getElementById('hamoji-stickers-layer');
  if (!layer || !Array.isArray(stickers) || !stickers.length) return;
  const daftarBlok = ukurBlokEditor();
  if (!daftarBlok.length) return;
  for (const s of stickers) {
    if (!s || !s.id || !s.anchorBid) continue;
    const el = layer.querySelector(`.hamoji-sticker[data-stk-id="${s.id}"]`);
    if (!el || el.classList.contains('dragging')) continue;
    const topBaru = hitungPosisiStikerTerjangkar(s, daftarBlok);
    el.style.top = `${topBaru}px`;
  }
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
      selaraskanPosisiStiker(snap);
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
