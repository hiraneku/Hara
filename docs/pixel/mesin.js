/* Studio Piksel Hara — Mesin Inti Uint32Array (Cel-Ready untuk Multi-Layer & Animasi),
   Algoritma Gambar Presisi Piksel (Bresenham, Pixel-Perfect L-Corner Removal, Elips,
   Poligon, Scanline Flood Fill Contiguous/Global, Color Replacer), & Undo/Redo berbasis Diff. */

import { rgbaKeU32, u32KeRgba, hexKeU32 } from './warna.js?v=20261215152734';

export const BATAS_UKURAN = { min: 4, max: 512 };
export const BATAS_RIWAYAT = 120;
export const MAKS_LAYER = 24;

export const BLEND_MODES = Object.freeze([
  { id: 'normal', nama: 'Normal' },
  { id: 'multiply', nama: 'Multiply' },
  { id: 'screen', nama: 'Screen' },
  { id: 'overlay', nama: 'Overlay' },
  { id: 'darken', nama: 'Darken' },
  { id: 'lighten', nama: 'Lighten' },
  { id: 'add', nama: 'Add' },
  /* Fase 8 · P8.5: 10 Blend Mode Lanjutan */
  { id: 'soft-light', nama: 'Soft Light' },
  { id: 'hard-light', nama: 'Hard Light' },
  { id: 'color-dodge', nama: 'Color Dodge' },
  { id: 'color-burn', nama: 'Color Burn' },
  { id: 'subtract', nama: 'Subtract' },
  { id: 'difference', nama: 'Difference' },
  { id: 'hue', nama: 'Hue' },
  { id: 'saturation', nama: 'Saturation' },
  { id: 'color', nama: 'Color' },
  { id: 'luminosity', nama: 'Luminosity' },
]);

function klonFx(fx) {
  if (!fx || typeof fx !== 'object') return null;
  const out = {};
  if (fx.outline) out.outline = { warna: fx.outline.warna ?? '#141722', arah: fx.outline.arah === 8 ? 8 : 4 };
  if (fx.shadow) out.shadow = {
    dx: Number(fx.shadow.dx ?? 1),
    dy: Number(fx.shadow.dy ?? 1),
    warna: fx.shadow.warna ?? '#0c0e16',
    opacity: Math.max(0.1, Math.min(1, Number(fx.shadow.opacity ?? 0.55))),
  };
  if (fx.glow) out.glow = {
    warna: fx.glow.warna ?? '#73eff7',
    radius: Math.max(1, Math.min(3, Math.round(fx.glow.radius) || 1)),
    kekuatan: Math.max(0.1, Math.min(1, Number(fx.glow.kekuatan ?? 0.6))),
  };
  return Object.keys(out).length ? out : null;
}

function klonAdjust(adj) {
  if (!adj || typeof adj !== 'object') return null;
  const jenis = ['invert', 'grayscale', 'hue', 'levels', 'posterize'].includes(adj.jenis) ? adj.jenis : 'grayscale';
  return {
    jenis,
    nilai: Number.isFinite(Number(adj.nilai)) ? Number(adj.nilai) : (jenis === 'posterize' ? 4 : jenis === 'hue' ? 30 : 0),
    gamma: Number.isFinite(Number(adj.gamma)) ? Math.max(0.25, Math.min(3, Number(adj.gamma))) : 1.15,
  };
}

export function normalisasiLayer(l, idx = 0) {
  const jenis = l?.jenis === 'group' ? 'group' : (l?.jenis === 'adjust' ? 'adjust' : 'pixel');
  return {
    id: l?.id || `L${idx + 1}`,
    nama: String(l?.nama || `Layer ${idx + 1}`).trim() || `Layer ${idx + 1}`,
    jenis,
    tampil: l?.tampil !== false,
    kunci: !!l?.kunci,
    alphaLock: !!l?.alphaLock,
    clipping: jenis === 'group' ? false : !!l?.clipping,
    opacity: Math.max(0, Math.min(1, Number.isFinite(Number(l?.opacity)) ? Number(l.opacity) : 1)),
    blend: BLEND_MODES.some(b => b.id === l?.blend) ? l.blend : 'normal',
    /* Fase 8 · P8.4 & P8.5: Group, Reference Layer, Live FX Stack, Adjustment Layer */
    collapsed: !!l?.collapsed,
    groupId: l?.groupId ? String(l.groupId) : null,
    isReference: jenis === 'pixel' && !!l?.isReference,
    fx: jenis === 'pixel' ? klonFx(l?.fx) : null,
    adjust: jenis === 'adjust' ? (klonAdjust(l?.adjust) || { jenis: 'grayscale', nilai: 0, gamma: 1 }) : null,
  };
}

export const PRESET_KANVAS = [
  { id: 'ikon', nama: 'Ikon Mini', lebar: 16, tinggi: 16 },
  { id: 'sprite', nama: 'Sprite Game', lebar: 32, tinggi: 32 },
  { id: 'karakter', nama: 'Karakter', lebar: 64, tinggi: 64 },
  { id: 'ilustrasi', nama: 'Ilustrasi', lebar: 128, tinggi: 128 },
  { id: 'hd', nama: 'Kanvas HD', lebar: 256, tinggi: 256 },
];

export const kunciCel = (layerId, frameId) => `${layerId}:${frameId}`;

/** Resolve kunci cel dengan menghormati Linked Cel (`proyek.celLinks`) — anti siklus. */
export function resolveKunciCel(proyek, layerId, frameId) {
  let k = kunciCel(layerId, frameId);
  const links = proyek?.celLinks;
  if (!links) return k;
  let langkah = 0;
  while (links[k] && langkah < 16) {
    k = links[k];
    langkah++;
  }
  return k;
}

/** Buat proyek pixel art baru dengan model siap Multi-Layer & Multi-Frame (Fase 2–4). */
export function buatProyekBaru({
  id = null,
  nama = 'Karya Piksel',
  lebar = 32,
  tinggi = 32,
  paletId = 'endesga32',
  paletKustom = [],
} = {}) {
  const w = Math.max(BATAS_UKURAN.min, Math.min(BATAS_UKURAN.max, Math.round(lebar) || 32));
  const h = Math.max(BATAS_UKURAN.min, Math.min(BATAS_UKURAN.max, Math.round(tinggi) || 32));
  const now = Date.now();
  const layerId = 'L1';
  const frameId = 'F1';
  return {
    id: id || `px_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    nama: String(nama || 'Karya Piksel').trim() || 'Karya Piksel',
    lebar: w,
    tinggi: h,
    dibuat: now,
    diubah: now,
    paletId,
    paletKustom: Array.isArray(paletKustom) ? paletKustom.slice(0, 64) : [],
    layerAktif: 0,
    frameAktif: 0,
    layer: [normalisasiLayer({ id: layerId, nama: 'Layer 1' }, 0)],
    frame: [{ id: frameId, durasi: 120 }],
    tags: [],
    celLinks: {},
    cels: { [kunciCel(layerId, frameId)]: new Uint32Array(w * h) },
  };
}

/** Snapshot penuh struktur proyek untuk Undo/Redo operasi Layer, Timeline, & Transformasi Kanvas. */
export function buatSnapshotStruktur(proyek) {
  const cels = {};
  for (const [k, v] of Object.entries(proyek.cels || {})) {
    if (v instanceof Uint32Array) cels[k] = v.slice();
  }
  return {
    lebar: proyek.lebar,
    tinggi: proyek.tinggi,
    layerAktif: proyek.layerAktif,
    frameAktif: proyek.frameAktif,
    layer: proyek.layer.map(l => ({ ...l, fx: klonFx(l.fx), adjust: klonAdjust(l.adjust) })),
    frame: proyek.frame.map(f => ({ ...f })),
    tags: Array.isArray(proyek.tags) ? proyek.tags.map(t => ({ ...t })) : [],
    celLinks: proyek.celLinks ? { ...proyek.celLinks } : {},
    cels,
  };
}

function pulihkanSnapshotStruktur(proyek, snap) {
  proyek.lebar = snap.lebar;
  proyek.tinggi = snap.tinggi;
  proyek.layerAktif = Math.min(snap.layer.length - 1, Math.max(0, snap.layerAktif || 0));
  proyek.frameAktif = Math.min(snap.frame.length - 1, Math.max(0, snap.frameAktif || 0));
  proyek.layer = snap.layer.map((l, i) => normalisasiLayer(l, i));
  proyek.frame = snap.frame.map(f => ({ ...f }));
  proyek.tags = Array.isArray(snap.tags) ? snap.tags.map(t => ({ ...t })) : [];
  proyek.celLinks = snap.celLinks ? { ...snap.celLinks } : {};
  const cels = {};
  for (const [k, v] of Object.entries(snap.cels || {})) {
    if (v instanceof Uint32Array) cels[k] = v.slice();
  }
  proyek.cels = cels;
  proyek.diubah = Date.now();
}

function idLayerBaru(proyek) {
  let n = proyek.layer.length + 1;
  const ada = new Set(proyek.layer.map(l => l.id));
  while (ada.has(`L${n}`)) n++;
  return `L${n}`;
}

/** Tambah layer baru tepat di atas layer aktif. */
export function tambahLayer(proyek, nama = null) {
  if (!proyek || proyek.layer.length >= MAKS_LAYER) return null;
  const id = idLayerBaru(proyek);
  const nomor = proyek.layer.length + 1;
  const baru = normalisasiLayer({ id, nama: nama || `Layer ${nomor}` }, nomor - 1);
  const sisipIdx = Math.min(proyek.layer.length, Math.max(0, proyek.layerAktif + 1));
  proyek.layer.splice(sisipIdx, 0, baru);
  for (const f of proyek.frame) {
    proyek.cels[kunciCel(id, f.id)] = new Uint32Array(proyek.lebar * proyek.tinggi);
  }
  proyek.layerAktif = sisipIdx;
  proyek.diubah = Date.now();
  return baru;
}

/** Tambah layer Group / Folder baru untuk mengelompokkan layer. */
export function tambahGroupLayer(proyek, nama = null) {
  if (!proyek || proyek.layer.length >= MAKS_LAYER) return null;
  const id = idLayerBaru(proyek);
  const baru = normalisasiLayer({ id, jenis: 'group', nama: nama || `Grup ${proyek.layer.filter(x => x.jenis === 'group').length + 1}` }, proyek.layer.length);
  const sisipIdx = Math.min(proyek.layer.length, Math.max(0, proyek.layerAktif + 1));
  proyek.layer.splice(sisipIdx, 0, baru);
  proyek.layerAktif = sisipIdx;
  proyek.diubah = Date.now();
  return baru;
}

/** Tambah Adjustment Layer non-destruktif tepat di atas layer aktif. */
export function tambahAdjustmentLayer(proyek, adjust = { jenis: 'hue', nilai: 25, gamma: 1.15 }) {
  if (!proyek || proyek.layer.length >= MAKS_LAYER) return null;
  const id = idLayerBaru(proyek);
  const namaMap = { grayscale: 'Adj: Grayscale', invert: 'Adj: Invert', hue: 'Adj: Hue Shift', levels: 'Adj: Levels', posterize: 'Adj: Posterize' };
  const adj = klonAdjust(adjust) || { jenis: 'grayscale', nilai: 0, gamma: 1 };
  const baru = normalisasiLayer({ id, jenis: 'adjust', nama: namaMap[adj.jenis] || 'Adjustment', adjust: adj }, proyek.layer.length);
  const sisipIdx = Math.min(proyek.layer.length, Math.max(0, proyek.layerAktif + 1));
  proyek.layer.splice(sisipIdx, 0, baru);
  proyek.layerAktif = sisipIdx;
  proyek.diubah = Date.now();
  return baru;
}

/** Ambil buffer gabungan dari semua Layer yang ditandai sebagai Reference Layer (untuk Smart Bucket). */
export function ambilBufferReferensi(proyek, frameIdx = proyek.frameAktif) {
  if (!proyek) return null;
  const refLayers = proyek.layer.filter(l => l.jenis === 'pixel' && l.isReference && l.tampil);
  if (!refLayers.length) return null;
  const frame = proyek.frame[frameIdx] || proyek.frame[0];
  if (!frame) return null;
  const out = new Uint32Array(proyek.lebar * proyek.tinggi);
  for (const l of refLayers) {
    const b = proyek.cels[resolveKunciCel(proyek, l.id, frame.id)];
    if (!b) continue;
    for (let i = 0; i < out.length; i++) if (b[i]) out[i] = gabungPikselMode(out[i], b[i], 'normal');
  }
  return out;
}

/** Hapus layer pada indeks tertentu (minimal 1 layer harus tersisa). */
export function hapusLayer(proyek, idx = proyek.layerAktif) {
  if (!proyek || proyek.layer.length <= 1) return false;
  if (idx < 0 || idx >= proyek.layer.length) return false;
  const [buang] = proyek.layer.splice(idx, 1);
  if (buang.jenis === 'group') {
    for (const l of proyek.layer) if (l.groupId === buang.id) l.groupId = null;
  }
  for (const f of proyek.frame) {
    const k = kunciCel(buang.id, f.id);
    delete proyek.cels[k];
    if (proyek.celLinks) delete proyek.celLinks[k];
  }
  if (proyek.layer[0]) proyek.layer[0].clipping = false;
  if (idx < proyek.layerAktif) proyek.layerAktif--;
  else if (idx === proyek.layerAktif) proyek.layerAktif = Math.max(0, Math.min(proyek.layer.length - 1, idx > 0 ? idx - 1 : 0));
  else proyek.layerAktif = Math.min(proyek.layer.length - 1, proyek.layerAktif);
  proyek.diubah = Date.now();
  return true;
}

/** Duplikat layer beserta seluruh cel di semua frame. */
export function duplikatLayer(proyek, idx = proyek.layerAktif) {
  if (!proyek || proyek.layer.length >= MAKS_LAYER) return null;
  const asal = proyek.layer[idx];
  if (!asal) return null;
  const id = idLayerBaru(proyek);
  const salinan = normalisasiLayer({ ...asal, id, nama: `${asal.nama} (Salinan)` }, idx + 1);
  proyek.layer.splice(idx + 1, 0, salinan);
  if (salinan.jenis === 'pixel') {
    const len = proyek.lebar * proyek.tinggi;
    for (const f of proyek.frame) {
      const src = proyek.cels[resolveKunciCel(proyek, asal.id, f.id)];
      proyek.cels[kunciCel(id, f.id)] = src instanceof Uint32Array ? src.slice() : new Uint32Array(len);
    }
  }
  proyek.layerAktif = idx + 1;
  proyek.diubah = Date.now();
  return salinan;
}

/** Geser urutan layer dari indeks `dari` ke `ke` (0 = paling bawah). */
export function geserUrutanLayer(proyek, dari, ke) {
  if (!proyek) return false;
  if (dari < 0 || dari >= proyek.layer.length || ke < 0 || ke >= proyek.layer.length || dari === ke) return false;
  const [item] = proyek.layer.splice(dari, 1);
  proyek.layer.splice(ke, 0, item);
  if (proyek.layer[0]) proyek.layer[0].clipping = false;
  proyek.layerAktif = ke;
  proyek.diubah = Date.now();
  return true;
}

/** Gabungkan layer `idx` ke layer tepat di bawahnya (`idx - 1`), menghormati Opacity, Blend Mode, & Clipping Mask. */
export function gabungKeBawah(proyek, idx = proyek.layerAktif) {
  if (!proyek || idx <= 0 || idx >= proyek.layer.length) return false;
  const atas = proyek.layer[idx];
  const bawah = proyek.layer[idx - 1];
  if ((atas.jenis && atas.jenis !== 'pixel') || (bawah.jenis && bawah.jenis !== 'pixel')) return false;
  const len = proyek.lebar * proyek.tinggi;
  const op = Math.max(0, Math.min(1, atas.opacity ?? 1));

  /* Pra-materialisasi semua cel layer bawah yang tertaut sebelum modifikasi
     agar merge pada frame induk tidak bocor ke frame anak Linked Cel! */
  if (proyek.celLinks) {
    const salinanBawah = new Map();
    for (const f of proyek.frame) {
      const kBawahAsli = kunciCel(bawah.id, f.id);
      const kBawahRes = resolveKunciCel(proyek, bawah.id, f.id);
      if (kBawahRes !== kBawahAsli) {
        const asalB = proyek.cels[kBawahRes];
        salinanBawah.set(kBawahAsli, asalB instanceof Uint32Array ? asalB.slice() : new Uint32Array(len));
      }
    }
    for (const [k, bufSalin] of salinanBawah.entries()) {
      proyek.cels[k] = bufSalin;
      delete proyek.celLinks[k];
    }
  }

  for (const f of proyek.frame) {
    const kBawahAsli = kunciCel(bawah.id, f.id);
    const kAtasAsli = kunciCel(atas.id, f.id);
    const kAtasRes = resolveKunciCel(proyek, atas.id, f.id);
    if (!(proyek.cels[kBawahAsli] instanceof Uint32Array)) proyek.cels[kBawahAsli] = new Uint32Array(len);
    const dst = proyek.cels[kBawahAsli];
    const rawBuf = proyek.cels[kAtasRes];
    const srcBuf = (rawBuf && atas.fx) ? terapkanFxNonDestruktif(rawBuf, proyek.lebar, proyek.tinggi, atas.fx) : rawBuf;
    if (srcBuf && atas.tampil && op > 0) {
      for (let i = 0; i < len; i++) {
        let src = srcBuf[i];
        if (!src) continue;
        if (atas.clipping) {
          const da = (dst[i] >>> 24) & 255;
          if (da === 0) continue;
          const sa = Math.round((((src >>> 24) & 255) * op * da) / 255);
          src = ((sa << 24) | (src & 0x00ffffff)) >>> 0;
        } else if (op < 1) {
          const sa = Math.round(((src >>> 24) & 255) * op);
          src = ((sa << 24) | (src & 0x00ffffff)) >>> 0;
        }
        dst[i] = gabungPikselMode(dst[i], src, atas.blend || 'normal');
      }
    }
    delete proyek.cels[kAtasAsli];
    if (proyek.celLinks) delete proyek.celLinks[kAtasAsli];
  }
  proyek.layer.splice(idx, 1);
  proyek.layerAktif = idx - 1;
  proyek.diubah = Date.now();
  return true;
}

/** Ambil (atau inisialisasi) buffer Uint32Array cel aktif (menghormati Linked Cel!). */
export function ambilCelAktif(proyek) {
  const l = proyek.layer[proyek.layerAktif] || proyek.layer[0];
  const f = proyek.frame[proyek.frameAktif] || proyek.frame[0];
  const k = resolveKunciCel(proyek, l.id, f.id);
  if (!(proyek.cels[k] instanceof Uint32Array) || proyek.cels[k].length !== proyek.lebar * proyek.tinggi) {
    proyek.cels[k] = new Uint32Array(proyek.lebar * proyek.tinggi);
  }
  return { kunci: k, buf: proyek.cels[k], layer: l, frame: f };
}

/** Bangun patch diff hemat memori antara snapshot sebelum & sesudah operasi gambar. */
export function buatPatchDiff(kunci, sebelum, sesudah) {
  let hitung = 0;
  const len = Math.min(sebelum.length, sesudah.length);
  for (let i = 0; i < len; i++) {
    if (sebelum[i] !== sesudah[i]) hitung++;
  }
  if (!hitung) return null;
  const idx = new Uint32Array(hitung);
  const lama = new Uint32Array(hitung);
  const baru = new Uint32Array(hitung);
  let p = 0;
  for (let i = 0; i < len; i++) {
    if (sebelum[i] !== sesudah[i]) {
      idx[p] = i;
      lama[p] = sebelum[i];
      baru[p] = sesudah[i];
      p++;
    }
  }
  return { kunci, idx, lama, baru };
}

/** Manajer Riwayat Undo / Redo Universal (Diff Piksel hemat RAM + Patch Struktural Layer/Kanvas). */
export function buatRiwayat() {
  const undoStack = [];
  const redoStack = [];
  return {
    dorong(patch) {
      if (!patch) return false;
      if (patch.jenis !== 'struktur' && !patch.idx?.length) return false;
      undoStack.push(patch);
      if (undoStack.length > BATAS_RIWAYAT) undoStack.shift();
      redoStack.length = 0;
      return true;
    },
    dorongStruktur(sebelum, sesudah) {
      if (!sebelum || !sesudah) return false;
      return this.dorong({ jenis: 'struktur', sebelum, sesudah });
    },
    undo(proyek) {
      const patch = undoStack.pop();
      if (!patch) return false;
      if (patch.jenis === 'struktur') {
        pulihkanSnapshotStruktur(proyek, patch.sebelum);
        redoStack.push(patch);
        return true;
      }
      const buf = proyek.cels[patch.kunci];
      if (!buf) return false;
      for (let i = 0; i < patch.idx.length; i++) {
        const pos = patch.idx[i];
        if (pos < buf.length) buf[pos] = patch.lama[i];
      }
      redoStack.push(patch);
      proyek.diubah = Date.now();
      return true;
    },
    redo(proyek) {
      const patch = redoStack.pop();
      if (!patch) return false;
      if (patch.jenis === 'struktur') {
        pulihkanSnapshotStruktur(proyek, patch.sesudah);
        undoStack.push(patch);
        return true;
      }
      const buf = proyek.cels[patch.kunci];
      if (!buf) return false;
      for (let i = 0; i < patch.idx.length; i++) {
        const pos = patch.idx[i];
        if (pos < buf.length) buf[pos] = patch.baru[i];
      }
      undoStack.push(patch);
      proyek.diubah = Date.now();
      return true;
    },
    kosongkan() { undoStack.length = 0; redoStack.length = 0; },
    bisaUndo: () => undoStack.length > 0,
    bisaRedo: () => redoStack.length > 0,
    jumlahUndo: () => undoStack.length,
    jumlahRedo: () => redoStack.length,
  };
}

function lumHsl(r, g, b) { return 0.3 * r + 0.59 * g + 0.11 * b; }
function clipColor(r, g, b) {
  const l = lumHsl(r, g, b);
  const n = Math.min(r, g, b), x = Math.max(r, g, b);
  if (n < 0) {
    const f = l / (l - n || 1);
    r = l + (r - l) * f; g = l + (g - l) * f; b = l + (b - l) * f;
  }
  if (x > 255) {
    const f = (255 - l) / (x - l || 1);
    r = l + (r - l) * f; g = l + (g - l) * f; b = l + (b - l) * f;
  }
  return [r, g, b];
}
function setLum(r, g, b, l) {
  const d = l - lumHsl(r, g, b);
  return clipColor(r + d, g + d, b + d);
}
function satHsl(r, g, b) { return Math.max(r, g, b) - Math.min(r, g, b); }
function setSat(r, g, b, s) {
  const arr = [{ k: 0, v: r }, { k: 1, v: g }, { k: 2, v: b }].sort((a, b) => a.v - b.v);
  if (arr[2].v > arr[0].v) {
    arr[1].v = ((arr[1].v - arr[0].v) * s) / (arr[2].v - arr[0].v);
    arr[2].v = s;
  } else {
    arr[1].v = 0; arr[2].v = 0;
  }
  arr[0].v = 0;
  const out = [0, 0, 0];
  for (const it of arr) out[it.k] = it.v;
  return out;
}

function campurKanal(d, s, mode) {
  switch (mode) {
    case 'multiply': return (d * s) / 255;
    case 'screen': return 255 - ((255 - d) * (255 - s)) / 255;
    case 'overlay': return d < 128 ? (2 * d * s) / 255 : 255 - (2 * (255 - d) * (255 - s)) / 255;
    case 'darken': return d < s ? d : s;
    case 'lighten': return d > s ? d : s;
    case 'add': return Math.min(255, d + s);
    case 'soft-light': {
      const dn = d / 255, sn = s / 255;
      const res = sn <= 0.5
        ? dn - (1 - 2 * sn) * dn * (1 - dn)
        : dn + (2 * sn - 1) * ((dn <= 0.25 ? ((16 * dn - 12) * dn + 4) * dn : Math.sqrt(dn)) - dn);
      return res * 255;
    }
    case 'hard-light': return s < 128 ? (2 * d * s) / 255 : 255 - (2 * (255 - d) * (255 - s)) / 255;
    case 'color-dodge': return s >= 255 ? 255 : Math.min(255, (d * 255) / (255 - s));
    case 'color-burn': return s <= 0 ? 0 : Math.max(0, 255 - ((255 - d) * 255) / s);
    case 'subtract': return Math.max(0, d - s);
    case 'difference': return Math.abs(d - s);
    default: return s;
  }
}

/** Alpha-blend 1 piksel src di atas dst dengan dukungan 17 Blend Modes (termasuk HSL non-separable). */
export function gabungPikselMode(dst, src, mode = 'normal') {
  const sa = (src >>> 24) & 255;
  if (sa === 0) return dst;
  const da = (dst >>> 24) & 255;
  if (da === 0) return src >>> 0;
  if (mode === 'normal' && sa === 255) return src >>> 0;

  const aS = sa / 255;
  const aD = da / 255;
  const aOut = aS + aD * (1 - aS);
  const sr = src & 255, sg = (src >>> 8) & 255, sb = (src >>> 16) & 255;
  const dr = dst & 255, dg = (dst >>> 8) & 255, db = (dst >>> 16) & 255;

  let br, bg, bb;
  if (mode === 'normal') { br = sr; bg = sg; bb = sb; }
  else if (mode === 'hue') {
    const [tr, tg, tb] = setSat(sr, sg, sb, satHsl(dr, dg, db));
    [br, bg, bb] = setLum(tr, tg, tb, lumHsl(dr, dg, db));
  } else if (mode === 'saturation') {
    const [tr, tg, tb] = setSat(dr, dg, db, satHsl(sr, sg, sb));
    [br, bg, bb] = setLum(tr, tg, tb, lumHsl(dr, dg, db));
  } else if (mode === 'color') {
    [br, bg, bb] = setLum(sr, sg, sb, lumHsl(dr, dg, db));
  } else if (mode === 'luminosity') {
    [br, bg, bb] = setLum(dr, dg, db, lumHsl(sr, sg, sb));
  } else {
    br = campurKanal(dr, sr, mode);
    bg = campurKanal(dg, sg, mode);
    bb = campurKanal(db, sb, mode);
  }

  /* Porter-Duff Source-Over dengan warna hasil blend pada area tumpang tindih */
  const cS = aS * (1 - aD);
  const cB = aS * aD;
  const cD = aD * (1 - aS);
  const r = Math.max(0, Math.min(255, Math.round((sr * cS + br * cB + dr * cD) / aOut)));
  const g = Math.max(0, Math.min(255, Math.round((sg * cS + bg * cB + dg * cD) / aOut)));
  const b = Math.max(0, Math.min(255, Math.round((sb * cS + bb * cB + db * cD) / aOut)));
  return rgbaKeU32(r, g, b, Math.round(aOut * 255));
}

/** Alpha-blend 1 piksel src di atas dst (Uint32 ABGR, mode Normal). */
export function gabungPiksel(dst, src) {
  return gabungPikselMode(dst, src, 'normal');
}

/** Tulis 1 titik kuas (ukuran 1–16 px, bentuk kotak/bulat) dengan dukungan Alpha Lock & Selection Mask. */
export function tulisKuas(buf, w, h, cx, cy, warna, {
  ukuran = 1,
  bentuk = 'kotak',
  timpa = false,
  alphaLock = false,
  mask = null,
  wrap = false,
} = {}) {
  const tulisSatu = i => {
    if (mask && !mask[i]) return;
    if (alphaLock) {
      const da = (buf[i] >>> 24) & 255;
      if (da === 0) return;
      if ((warna >>> 24) === 0) return; // Alpha Lock melindungi piksel agar tidak terhapus transparan
      const campur = timpa ? (warna >>> 0) : gabungPiksel(buf[i], warna);
      buf[i] = ((da << 24) | (campur & 0x00ffffff)) >>> 0;
      return;
    }
    buf[i] = timpa ? (warna >>> 0) : gabungPiksel(buf[i], warna);
  };

  const sz = Math.max(1, Math.min(16, Math.round(ukuran) || 1));
  if (sz === 1) {
    let px = Math.round(cx), py = Math.round(cy);
    if (wrap) { px = ((px % w) + w) % w; py = ((py % h) + h) % h; }
    else if (px < 0 || py < 0 || px >= w || py >= h) return;
    tulisSatu(py * w + px);
    return;
  }
  const offset = Math.floor((sz - 1) / 2);
  const r = sz / 2;
  const r2 = r * r;
  for (let dy = 0; dy < sz; dy++) {
    let py = Math.round(cy) - offset + dy;
    if (wrap) py = ((py % h) + h) % h;
    else if (py < 0 || py >= h) continue;
    for (let dx = 0; dx < sz; dx++) {
      let px = Math.round(cx) - offset + dx;
      if (wrap) px = ((px % w) + w) % w;
      else if (px < 0 || px >= w) continue;
      if (bentuk === 'bulat') {
        const rx = dx + 0.5 - r;
        const ry = dy + 0.5 - r;
        if (rx * rx + ry * ry > r2 + 0.15) continue;
      }
      tulisSatu(py * w + px);
    }
  }
}

/** Algoritma garis Bresenham — menghasilkan array titik piksel [x, y] mulus tanpa celah. */
export function titikGaris(x0, y0, x1, y1) {
  if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) return [];
  let x = Math.round(x0), y = Math.round(y0);
  const tx = Math.round(x1), ty = Math.round(y1);
  const dx = Math.abs(tx - x);
  const dy = Math.abs(ty - y);
  const sx = x < tx ? 1 : -1;
  const sy = y < ty ? 1 : -1;
  let err = dx - dy;
  const out = [];
  while (true) {
    out.push([x, y]);
    if (x === tx && y === ty) break;
    const e2 = err * 2;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return out;
}

/**
 * Algoritma Pixel-Perfect Stroke (penghapusan L-corner ala Aseprite):
 * Jika 3 titik berurutan membentuk sudut siku 90° (orthogonal-orthogonal yang diagonalnya
 * tepat 1 langkah), titik tengah (jaggy) dibuang sehingga garis 1px selalu bersih!
 */
export function filterPixelPerfect(titikList) {
  if (!Array.isArray(titikList) || titikList.length < 3) return titikList ? titikList.slice() : [];
  /* Hilangkan duplikat berurutan terlebih dahulu */
  const bersih = [titikList[0]];
  for (let i = 1; i < titikList.length; i++) {
    const prev = bersih[bersih.length - 1];
    if (titikList[i][0] !== prev[0] || titikList[i][1] !== prev[1]) bersih.push(titikList[i]);
  }
  if (bersih.length < 3) return bersih;

  const hasil = [bersih[0]];
  let i = 1;
  while (i < bersih.length - 1) {
    const a = hasil[hasil.length - 1];
    const b = bersih[i];
    const c = bersih[i + 1];
    const abOrtho = (a[0] === b[0] && Math.abs(a[1] - b[1]) === 1) || (a[1] === b[1] && Math.abs(a[0] - b[0]) === 1);
    const bcOrtho = (b[0] === c[0] && Math.abs(b[1] - c[1]) === 1) || (b[1] === c[1] && Math.abs(b[0] - c[0]) === 1);
    const acDiag = Math.abs(a[0] - c[0]) === 1 && Math.abs(a[1] - c[1]) === 1;
    if (abOrtho && bcOrtho && acDiag) {
      /* Lewati b (L-corner), langsung ambil c */
      hasil.push(c);
      i += 2;
    } else {
      hasil.push(b);
      i += 1;
    }
  }
  if (i === bersih.length - 1) hasil.push(bersih[i]);
  return hasil;
}

/** Titik-titik persegi panjang (garis luar atau penuh terisi). */
export function titikPersegi(x0, y0, x1, y1, isi = false) {
  const minX = Math.min(Math.round(x0), Math.round(x1));
  const maxX = Math.max(Math.round(x0), Math.round(x1));
  const minY = Math.min(Math.round(y0), Math.round(y1));
  const maxY = Math.max(Math.round(y0), Math.round(y1));
  const out = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (isi || x === minX || x === maxX || y === minY || y === maxY) out.push([x, y]);
    }
  }
  return out;
}

/** Titik-titik elips simetris piksel-tajam (garis luar atau terisi). */
export function titikElips(x0, y0, x1, y1, isi = false) {
  const minX = Math.min(Math.round(x0), Math.round(x1));
  const maxX = Math.max(Math.round(x0), Math.round(x1));
  const minY = Math.min(Math.round(y0), Math.round(y1));
  const maxY = Math.max(Math.round(y0), Math.round(y1));
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  if (w <= 2 || h <= 2) return titikPersegi(minX, minY, maxX, maxY, true);

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = w / 2;
  const ry = h / 2;
  const dalam = (x, y) => {
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    return nx * nx + ny * ny <= 1.0;
  };
  const out = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!dalam(x, y)) continue;
      if (isi) {
        out.push([x, y]);
      } else if (!dalam(x - 1, y) || !dalam(x + 1, y) || !dalam(x, y - 1) || !dalam(x, y + 1)) {
        out.push([x, y]);
      }
    }
  }
  return out;
}

/** Titik-titik poligon (tepi Bresenham + scanline fill bila `isi === true`). */
export function titikPoligon(verteks, isi = false) {
  if (!Array.isArray(verteks) || verteks.length < 2) return verteks ? verteks.slice() : [];
  const unik = new Map();
  const tambah = (x, y) => unik.set(`${x},${y}`, [x, y]);

  for (let i = 0; i < verteks.length; i++) {
    const a = verteks[i];
    const b = verteks[(i + 1) % verteks.length];
    if (i === verteks.length - 1 && verteks.length === 2) break;
    for (const [x, y] of titikGaris(a[0], a[1], b[0], b[1])) tambah(x, y);
  }

  if (isi && verteks.length >= 3) {
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of verteks) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const nodes = [];
      let j = verteks.length - 1;
      for (let i = 0; i < verteks.length; i++) {
        const yi = verteks[i][1], yj = verteks[j][1];
        if ((yi < y && yj >= y) || (yj < y && yi >= y)) {
          const xi = verteks[i][0], xj = verteks[j][0];
          nodes.push(xi + ((y - yi) / (yj - yi)) * (xj - xi));
        }
        j = i;
      }
      nodes.sort((a, b) => a - b);
      for (let k = 0; k < nodes.length - 1; k += 2) {
        const sx = Math.ceil(nodes[k]);
        const ex = Math.floor(nodes[k + 1]);
        for (let x = sx; x <= ex; x++) tambah(x, y);
      }
    }
  }
  return [...unik.values()];
}

function cocokWarna(a, b, toleransi) {
  if (toleransi <= 0) return a === b;
  const ca = u32KeRgba(a), cb = u32KeRgba(b);
  return Math.abs(ca.r - cb.r) <= toleransi &&
    Math.abs(ca.g - cb.g) <= toleransi &&
    Math.abs(ca.b - cb.b) <= toleransi &&
    Math.abs(ca.a - cb.a) <= toleransi;
}

/** Scanline Flood Fill non-rekursif (mode Contiguous/Global + Alpha Lock + Selection Mask). */
export function floodFill(buf, w, h, sx, sy, warnaBaru, { global = false, toleransi = 0, alphaLock = false, mask = null } = {}) {
  const x0 = Math.round(sx), y0 = Math.round(sy);
  if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) return 0;
  const i0 = y0 * w + x0;
  if (mask && !mask[i0]) return 0;
  const target = buf[i0];
  if (alphaLock && ((target >>> 24) === 0)) return 0;
  const ganti = warnaBaru >>> 0;
  if (toleransi <= 0 && target === ganti) return 0;

  const tulis = i => {
    if (alphaLock) {
      const da = (buf[i] >>> 24) & 255;
      if (da === 0) return false;
      const baru = ((da << 24) | (ganti & 0x00ffffff)) >>> 0;
      if (buf[i] === baru) return false;
      buf[i] = baru;
      return true;
    }
    buf[i] = ganti;
    return true;
  };

  let diubah = 0;
  if (global) {
    for (let i = 0; i < w * h; i++) {
      if (mask && !mask[i]) continue;
      if (cocokWarna(buf[i], target, toleransi) && tulis(i)) diubah++;
    }
    return diubah;
  }

  const visited = new Uint8Array(w * h);
  const stack = [x0, y0];
  const boleh = i => !visited[i] && (!mask || mask[i]) && cocokWarna(buf[i], target, toleransi);
  while (stack.length) {
    const cy = stack.pop();
    let cx = stack.pop();
    const row = cy * w;
    while (cx >= 0 && boleh(row + cx)) cx--;
    cx++;
    let spanUp = false, spanDown = false;
    while (cx < w && boleh(row + cx)) {
      visited[row + cx] = 1;
      if (tulis(row + cx)) diubah++;
      if (cy > 0) {
        const okUp = boleh((cy - 1) * w + cx);
        if (!spanUp && okUp) { stack.push(cx, cy - 1); spanUp = true; }
        else if (spanUp && !okUp) spanUp = false;
      }
      if (cy < h - 1) {
        const okDn = boleh((cy + 1) * w + cx);
        if (!spanDown && okDn) { stack.push(cx, cy + 1); spanDown = true; }
        else if (spanDown && !okDn) spanDown = false;
      }
      cx++;
    }
  }
  return diubah;
}

/** Ganti seluruh piksel `warnaLama` dengan `warnaBaru` pada cel aktif (mendukung Alpha Lock & Mask). */
export function gantiWarnaCel(buf, warnaLama, warnaBaru, { alphaLock = false, mask = null } = {}) {
  const lama = warnaLama >>> 0;
  const baru = warnaBaru >>> 0;
  if (lama === baru) return 0;
  if (alphaLock && ((lama >>> 24) === 0)) return 0;
  let hitung = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    if (buf[i] === lama) {
      if (alphaLock) {
        const da = (buf[i] >>> 24) & 255;
        buf[i] = ((da << 24) | (baru & 0x00ffffff)) >>> 0;
      } else {
        buf[i] = baru;
      }
      hitung++;
    }
  }
  return hitung;
}

function terapkanFxNonDestruktif(src, w, h, fx) {
  if (!fx) return src;
  let out = src;
  const pastikanSalinan = () => { if (out === src) out = src.slice(); };

  if (fx.shadow) {
    pastikanSalinan();
    const dx = Math.round(fx.shadow.dx || 1);
    const dy = Math.round(fx.shadow.dy || 1);
    const shCol = hexKeU32(fx.shadow.warna || '#0c0e16');
    const shA = Math.max(1, Math.min(255, Math.round(255 * (fx.shadow.opacity ?? 0.55))));
    const shPx = ((shA << 24) | (shCol & 0x00ffffff)) >>> 0;
    const base = out.slice();
    for (let y = 0; y < h; y++) {
      const sy = y - dy;
      if (sy < 0 || sy >= h) continue;
      for (let x = 0; x < w; x++) {
        const sx = x - dx;
        if (sx < 0 || sx >= w) continue;
        const i = y * w + x;
        if (((base[i] >>> 24) & 255) > 0) continue;
        if (((base[sy * w + sx] >>> 24) & 255) > 0) out[i] = shPx;
      }
    }
  }
  if (fx.glow) {
    pastikanSalinan();
    const rad = Math.max(1, Math.min(3, Math.round(fx.glow.radius) || 1));
    const gc = hexKeU32(fx.glow.warna || '#73eff7');
    const gk = Math.max(0.1, Math.min(1, Number(fx.glow.kekuatan ?? 0.6)));
    const base = out.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (((base[i] >>> 24) & 255) > 0) continue;
        let dMin = 99;
        for (let oy = -rad; oy <= rad; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= h) continue;
          for (let ox = -rad; ox <= rad; ox++) {
            const nx = x + ox;
            if (nx < 0 || nx >= w) continue;
            if (((base[ny * w + nx] >>> 24) & 255) > 0) {
              const d = Math.hypot(ox, oy);
              if (d < dMin) dMin = d;
            }
          }
        }
        if (dMin <= rad + 0.25) {
          const ga = Math.round(210 * gk * (1 - (dMin - 0.5) / (rad + 0.6)));
          if (ga > 4) out[i] = ((ga << 24) | (gc & 0x00ffffff)) >>> 0;
        }
      }
    }
  }
  if (fx.outline) {
    pastikanSalinan();
    const oc = hexKeU32(fx.outline.warna || '#141722') >>> 0;
    const dirs = fx.outline.arah === 8
      ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
      : [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const base = out.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (((base[i] >>> 24) & 255) > 0) continue;
        for (let d = 0; d < dirs.length; d++) {
          const nx = x + dirs[d][0], ny = y + dirs[d][1];
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && ((base[ny * w + nx] >>> 24) & 255) > 0) {
            out[i] = oc;
            break;
          }
        }
      }
    }
  }
  return out;
}

function terapkanAdjustment(out, adj, op = 1) {
  if (!adj || op <= 0) return;
  const k = Math.max(0, Math.min(1, op));
  for (let i = 0; i < out.length; i++) {
    const u = out[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const r0 = u & 255, g0 = (u >>> 8) & 255, b0 = (u >>> 16) & 255;
    let r = r0, g = g0, b = b0;
    if (adj.jenis === 'grayscale') {
      const l = 0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0;
      r = g = b = l;
    } else if (adj.jenis === 'invert') {
      r = 255 - r0; g = 255 - g0; b = 255 - b0;
    } else if (adj.jenis === 'posterize') {
      const lv = Math.max(2, Math.min(16, Math.round(adj.nilai) || 4));
      const step = 255 / (lv - 1);
      r = Math.round(r0 / step) * step;
      g = Math.round(g0 / step) * step;
      b = Math.round(b0 / step) * step;
    } else if (adj.jenis === 'levels') {
      const invG = 1 / Math.max(0.25, Math.min(3, Number(adj.gamma) || 1.15));
      r = Math.pow(r0 / 255, invG) * 255;
      g = Math.pow(g0 / 255, invG) * 255;
      b = Math.pow(b0 / 255, invG) * 255;
    } else if (adj.jenis === 'hue') {
      const ang = ((Number(adj.nilai) || 30) * Math.PI) / 180;
      const cosA = Math.cos(ang), sinA = Math.sin(ang);
      const m0 = 0.299 + 0.701 * cosA + 0.168 * sinA;
      const m1 = 0.587 - 0.587 * cosA + 0.330 * sinA;
      const m2 = 0.114 - 0.114 * cosA - 0.497 * sinA;
      r = m0 * r0 + m1 * g0 + m2 * b0;
      g = (0.299 - 0.299 * cosA - 0.328 * sinA) * r0 + (0.587 + 0.413 * cosA + 0.035 * sinA) * g0 + (0.114 - 0.114 * cosA + 0.292 * sinA) * b0;
      b = (0.299 - 0.299 * cosA + 1.250 * sinA) * r0 + (0.587 - 0.587 * cosA - 1.050 * sinA) * g0 + (0.114 + 0.886 * cosA - 0.203 * sinA) * b0;
    }
    const nr = Math.max(0, Math.min(255, Math.round(r0 * (1 - k) + r * k)));
    const ng = Math.max(0, Math.min(255, Math.round(g0 * (1 - k) + g * k)));
    const nb = Math.max(0, Math.min(255, Math.round(b0 * (1 - k) + b * k)));
    out[i] = rgbaKeU32(nr, ng, nb, a);
  }
}

/** Komposisi seluruh layer tampak pada frame aktif dengan 17 Blend Modes, Layer Groups, Adjustment, Live FX, & Clipping Mask! */
export function komposisiFrame(proyek, frameIdx = proyek.frameAktif, { sisipFloating = null } = {}) {
  const len = proyek.lebar * proyek.tinggi;
  const out = new Uint32Array(len);
  const frame = proyek.frame[frameIdx] || proyek.frame[0];
  if (!frame) return out;

  /* Peta grup untuk menghormati visibilitas & opasitas induk grup */
  const grupMap = new Map();
  for (const l of proyek.layer) {
    if (l.jenis === 'group') grupMap.set(l.id, l);
  }

  /* Simpan buffer alpha base-layer terbaru untuk layer-layer Clipping Mask di atasnya */
  let baseBuf = null;
  let baseOp = 1;

  for (let li = 0; li < proyek.layer.length; li++) {
    const l = proyek.layer[li];
    if (l.jenis === 'group') continue;
    const parent = l.groupId ? grupMap.get(l.groupId) : null;
    const parentTampil = !parent || parent.tampil !== false;
    const parentOp = parent ? Math.max(0, Math.min(1, parent.opacity ?? 1)) : 1;

    if (l.jenis === 'adjust') {
      if (l.tampil && parentTampil && l.opacity > 0 && parentOp > 0) {
        terapkanAdjustment(out, l.adjust, (l.opacity ?? 1) * parentOp);
      }
      continue;
    }

    const isClip = !!l.clipping && li > 0;
    const rawBuf = proyek.cels[resolveKunciCel(proyek, l.id, frame.id)];

    if (!isClip) {
      baseBuf = (l.tampil && parentTampil) ? rawBuf : null;
      baseOp = (l.tampil && parentTampil) ? Math.max(0, Math.min(1, (l.opacity ?? 1) * parentOp)) : 0;
    }

    if (!l.tampil || !parentTampil || l.opacity <= 0 || parentOp <= 0) continue;
    const op = Math.max(0, Math.min(1, (l.opacity ?? 1) * parentOp));
    const mode = l.blend || 'normal';

    /* Jika ada floating selection pada layer aktif, gabungkan non-destruktif saat komposisi */
    let buf = rawBuf;
    if (sisipFloating && li === proyek.layerAktif) {
      buf = rawBuf ? rawBuf.slice() : new Uint32Array(len);
      const { frag, x: fx, y: fy } = sisipFloating;
      const rx = Math.round(fx), ry = Math.round(fy);
      for (let dy = 0; dy < frag.h; dy++) {
        const py = ry + dy;
        if (py < 0 || py >= proyek.tinggi) continue;
        for (let dx = 0; dx < frag.w; dx++) {
          const px = rx + dx;
          if (px < 0 || px >= proyek.lebar) continue;
          const fi = dy * frag.w + dx;
          if (frag.mask && !frag.mask[fi]) continue;
          const sVal = frag.data[fi];
          if ((sVal >>> 24) === 0) continue;
          const di = py * proyek.lebar + px;
          buf[di] = gabungPiksel(buf[di], sVal);
        }
      }
    }
    if (!buf) continue;
    if (l.fx) buf = terapkanFxNonDestruktif(buf, proyek.lebar, proyek.tinggi, l.fx);
    if (isClip && (!baseBuf || baseOp <= 0)) continue;

    for (let i = 0; i < len; i++) {
      let src = buf[i];
      if (!src) continue;
      let a = (src >>> 24) & 255;
      if (isClip) {
        const ba = ((baseBuf[i] >>> 24) & 255) * baseOp;
        if (ba <= 0) continue;
        a = Math.round((a * op * ba) / 255);
      } else if (op < 1) {
        a = Math.round(a * op);
      }
      if (a <= 0) continue;
      src = ((a << 24) | (src & 0x00ffffff)) >>> 0;
      out[i] = gabungPikselMode(out[i], src, mode);
    }
  }
  return out;
}

/** Render 1 layer tunggal menjadi dataURL PNG kecil untuk thumbnail Panel Layer. */
export function renderThumbLayer(proyek, layerId, frameIdx = proyek.frameAktif) {
  if (typeof document === 'undefined') return '';
  const frame = proyek.frame[frameIdx] || proyek.frame[0];
  if (!frame) return '';
  const buf = proyek.cels[resolveKunciCel(proyek, layerId, frame.id)];
  if (!buf) return '';
  try {
    const cv = document.createElement('canvas');
    cv.width = proyek.lebar;
    cv.height = proyek.tinggi;
    const c = cv.getContext('2d');
    const id = c.createImageData(proyek.lebar, proyek.tinggi);
    new Uint32Array(id.data.buffer).set(buf);
    c.putImageData(id, 0, 0);
    return cv.toDataURL('image/png');
  } catch {
    return '';
  }
}

/** Render proyek menjadi elemen <canvas> tajam (skala nearest-neighbor 1×–16×, opsi latar solid). */
export function renderKeKanvas(proyek, { skala = 1, latarHex = null } = {}) {
  const s = Math.max(1, Math.min(32, Math.round(skala) || 1));
  const srcCv = document.createElement('canvas');
  srcCv.width = proyek.lebar;
  srcCv.height = proyek.tinggi;
  const sctx = srcCv.getContext('2d');
  const imgData = sctx.createImageData(proyek.lebar, proyek.tinggi);
  const komp = komposisiFrame(proyek);
  new Uint32Array(imgData.data.buffer).set(komp);
  sctx.putImageData(imgData, 0, 0);

  if (s === 1 && !latarHex) return srcCv;
  const out = document.createElement('canvas');
  out.width = proyek.lebar * s;
  out.height = proyek.tinggi * s;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = false;
  if (latarHex) {
    octx.fillStyle = latarHex;
    octx.fillRect(0, 0, out.width, out.height);
  }
  octx.drawImage(srcCv, 0, 0, out.width, out.height);
  return out;
}

/** Buat karya starter kecil 16×16 (permata berkilau) untuk demo galeri awal jika masih kosong. */
export function buatProyekStarter() {
  const p = buatProyekBaru({ nama: 'Permata Hara', lebar: 16, tinggi: 16, paletId: 'sweetie16' });
  const { buf } = ambilCelAktif(p);
  const peta = {
    '.': 0,
    'k': hexKeU32('#1a1c2c'),
    'd': hexKeU32('#29366f'),
    'b': hexKeU32('#3b5dc9'),
    'c': hexKeU32('#41a6f6'),
    'l': hexKeU32('#73eff7'),
    'w': hexKeU32('#f4f4f4'),
  };
  const pola = [
    '................',
    '......kkkk......',
    '....kkllllkk....',
    '...klwwllccck...',
    '..klwllccccbbk..',
    '..kllccccbbbbk..',
    '..kccccbbbbddk..',
    '...kccbbbbddk...',
    '....kcbbbddk....',
    '.....kbbddk.....',
    '......kddk......',
    '.......kk.......',
    '................',
    '................',
    '................',
    '................',
  ];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      buf[y * 16 + x] = peta[pola[y][x]] || 0;
    }
  }
  return p;
}
