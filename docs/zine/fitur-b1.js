/* Studio Zine & Komik — Logika Murni Batch 1 (0 DOM, 100% offline):
   - Preset tata letak tambahan (4-Koma Jepang, Splash+Inset, Diagonal Slash)
   - Gaya bingkai tinta, preset font Canvas 2D nyata (fix bug var(--sans)), jenis halaman & arah baca
   - Swap panel, reorder halaman, duplikat/layer balon, box hit-test balon & interning Undo ringan */

export const TATA_LETAK_B1 = Object.freeze([
  { id: 'yonkoma', label: '4-Koma', slots: [
    [0.08, 0, 0.84, 0.25],
    [0.08, 0.25, 0.84, 0.25],
    [0.08, 0.50, 0.84, 0.25],
    [0.08, 0.75, 0.84, 0.25],
  ] },
  { id: 'splash', label: 'Splash + Inset', slots: [
    [0, 0, 1, 1],
    [0.56, 0.58, 0.40, 0.36],
  ] },
  { id: 'diagonal', label: 'Diagonal', slots: [
    [0, 0, 1, 0.56],
    [0, 0.44, 1, 0.56],
  ], polys: [
    [[0, 0], [1, 0], [1, 0.42], [0, 0.58]],
    [[0, 0.60], [1, 0.44], [1, 1], [0, 1]],
  ] },
]);

export const GAYA_BINGKAI = Object.freeze([
  { id: 'solid',  label: 'Tinta Solid' },
  { id: 'ganda',  label: 'Garis Ganda' },
  { id: 'sketsa', label: 'Sketsa' },
  { id: 'bleed',  label: 'Tanpa Tepi' },
]);

export const FONT_BALON = Object.freeze([
  { id: 'komik',  label: 'Komik',     css: '"Trebuchet MS", "Comic Sans MS", system-ui, sans-serif', berat: '700' },
  { id: 'tegas',  label: 'Tegas SFX', css: '"Impact", "Arial Black", system-ui, sans-serif', berat: '900 italic' },
  { id: 'mesin',  label: 'Mesin Tik', css: 'ui-monospace, "Courier New", monospace', berat: '700' },
  { id: 'tangan', label: 'Sastra',    css: 'Georgia, "Times New Roman", serif', berat: '700' },
]);

export const JENIS_HALAMAN_ZINE = Object.freeze([
  { id: 'sampul',  label: 'Sampul' },
  { id: 'isi',     label: 'Isi' },
  { id: 'penutup', label: 'Penutup' },
]);

export const ARAH_BACA_ZINE = Object.freeze([
  { id: 'ltr',     label: 'Kiri → Kanan' },
  { id: 'rtl',     label: 'Manga (RTL)' },
  { id: 'webtoon', label: 'Webtoon ↓' },
]);

const PETA_FONT = new Map(FONT_BALON.map(f => [f.id, f]));
export const infoFontBalon = id => PETA_FONT.get(id) || FONT_BALON[0];

export function fontCanvasBalon(b) {
  const f = infoFontBalon(b?.font || (b?.jenis === 'sfx' ? 'tegas' : (b?.jenis === 'narasi' ? 'tangan' : 'komik')));
  return `${f.berat} ${Number(b?.ukuranFont) || 24}px ${f.css}`;
}

export function tukarPanelHalaman(halaman, idxA, idxB) {
  if (!halaman?.panel || idxA === idxB) return false;
  if (idxA < 0 || idxB < 0 || idxA >= halaman.panel.length || idxB >= halaman.panel.length) return false;
  const tmp = halaman.panel[idxA];
  halaman.panel[idxA] = halaman.panel[idxB];
  halaman.panel[idxB] = tmp;
  return true;
}

export function geserUrutanHalaman(proyek, fromIdx, toIdx) {
  if (!Array.isArray(proyek?.halaman) || fromIdx === toIdx) return fromIdx;
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= proyek.halaman.length || toIdx >= proyek.halaman.length) return fromIdx;
  const [item] = proyek.halaman.splice(fromIdx, 1);
  proyek.halaman.splice(toIdx, 0, item);
  return toIdx;
}

export function duplikatBalonHalaman(halaman, balonId, buatId) {
  const src = halaman?.balon?.find(x => x.id === balonId);
  if (!src) return null;
  const salin = {
    ...src,
    id: buatId ? buatId('b') : `b-${Date.now().toString(36)}`,
    x: Math.min(0.92, src.x + 0.05),
    y: Math.min(0.92, src.y + 0.05),
  };
  halaman.balon.push(salin);
  return salin;
}

export function geserLayerBalon(halaman, balonId, arah = 'naik') {
  const arr = halaman?.balon;
  if (!Array.isArray(arr)) return false;
  const i = arr.findIndex(x => x.id === balonId);
  if (i < 0) return false;
  const t = arah === 'naik' ? i + 1 : i - 1;
  if (t < 0 || t >= arr.length) return false;
  [arr[i], arr[t]] = [arr[t], arr[i]];
  return true;
}

export function hitungBoxBalonNorm(b) {
  const fs = Number(b?.ukuranFont) || 24;
  const panjang = String(b?.teks || '').length;
  const karakterPerBaris = Math.max(8, Math.round((Number(b?.lebar || 0.38) * 800) / (fs * 0.6)));
  const baris = Math.max(1, Math.ceil(panjang / karakterPerBaris));
  const halfW = Math.max(0.08, (Number(b?.lebar || 0.38) * 0.56));
  const halfH = Math.max(0.055, ((baris * fs * 1.32 + 36) / 1000) * 0.62);
  return { cx: b.x, cy: b.y, halfW, halfH };
}

/* ── Interning gambar untuk Undo/Redo ringan (menghindari duplikasi base64 multi-MB di RAM) ── */
export function buatPoolUndoZine(maks = 25) {
  const gambarPool = new Map();
  let seq = 0;
  let undo = [];
  let redo = [];

  const intern = src => {
    if (!src || src.length < 256) return src;
    for (const [k, v] of gambarPool.entries()) { if (v === src) return k; }
    const token = `__imgref_${++seq}__`;
    gambarPool.set(token, src);
    return token;
  };
  const deintern = s => (typeof s === 'string' && s.startsWith('__imgref_')) ? (gambarPool.get(s) || '') : s;

  const pack = p => JSON.stringify(p, (k, v) => (k === 'src' && typeof v === 'string' ? intern(v) : v));
  const unpack = raw => JSON.parse(raw, (k, v) => (k === 'src' && typeof v === 'string' ? deintern(v) : v));

  return {
    catat(proyek) {
      undo.push(pack(proyek));
      if (undo.length > maks) undo.shift();
      redo = [];
    },
    undo(sekarang) {
      if (!undo.length) return null;
      redo.push(pack(sekarang));
      return unpack(undo.pop());
    },
    redo(sekarang) {
      if (!redo.length) return null;
      undo.push(pack(sekarang));
      return unpack(redo.pop());
    },
    bisaUndo: () => undo.length > 0,
    bisaRedo: () => redo.length > 0,
    reset() { undo = []; redo = []; gambarPool.clear(); },
  };
}
