/* Studio Piksel Hara — Mesin Inti Uint32Array (Cel-Ready untuk Multi-Layer & Animasi),
   Algoritma Gambar Presisi Piksel (Bresenham, Pixel-Perfect L-Corner Removal, Elips,
   Poligon, Scanline Flood Fill Contiguous/Global, Color Replacer), & Undo/Redo berbasis Diff. */

import { rgbaKeU32, u32KeRgba, hexKeU32 } from './warna.js?v=20261213083342';

export const BATAS_UKURAN = { min: 4, max: 512 };
export const BATAS_RIWAYAT = 120;

export const PRESET_KANVAS = [
  { id: 'ikon', nama: 'Ikon Mini', lebar: 16, tinggi: 16 },
  { id: 'sprite', nama: 'Sprite Game', lebar: 32, tinggi: 32 },
  { id: 'karakter', nama: 'Karakter', lebar: 64, tinggi: 64 },
  { id: 'ilustrasi', nama: 'Ilustrasi', lebar: 128, tinggi: 128 },
  { id: 'hd', nama: 'Kanvas HD', lebar: 256, tinggi: 256 },
];

export const kunciCel = (layerId, frameId) => `${layerId}:${frameId}`;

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
    layer: [{ id: layerId, nama: 'Layer 1', tampil: true, kunci: false, opacity: 1, blend: 'normal' }],
    frame: [{ id: frameId, durasi: 120 }],
    cels: { [kunciCel(layerId, frameId)]: new Uint32Array(w * h) },
  };
}

/** Ambil (atau inisialisasi) buffer Uint32Array cel aktif. */
export function ambilCelAktif(proyek) {
  const l = proyek.layer[proyek.layerAktif] || proyek.layer[0];
  const f = proyek.frame[proyek.frameAktif] || proyek.frame[0];
  const k = kunciCel(l.id, f.id);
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

/** Manajer Riwayat Undo / Redo berbasis Diff Piksel. */
export function buatRiwayat() {
  const undoStack = [];
  const redoStack = [];
  return {
    dorong(patch) {
      if (!patch || !patch.idx?.length) return false;
      undoStack.push(patch);
      if (undoStack.length > BATAS_RIWAYAT) undoStack.shift();
      redoStack.length = 0;
      return true;
    },
    undo(proyek) {
      const patch = undoStack.pop();
      if (!patch) return false;
      const buf = proyek.cels[patch.kunci];
      if (!buf) return false;
      for (let i = 0; i < patch.idx.length; i++) buf[patch.idx[i]] = patch.lama[i];
      redoStack.push(patch);
      proyek.diubah = Date.now();
      return true;
    },
    redo(proyek) {
      const patch = redoStack.pop();
      if (!patch) return false;
      const buf = proyek.cels[patch.kunci];
      if (!buf) return false;
      for (let i = 0; i < patch.idx.length; i++) buf[patch.idx[i]] = patch.baru[i];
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

/** Alpha-blend 1 piksel src di atas dst (Uint32 ABGR). */
export function gabungPiksel(dst, src) {
  const sa = (src >>> 24) & 255;
  if (sa === 0) return dst;
  if (sa === 255) return src >>> 0;
  const da = (dst >>> 24) & 255;
  if (da === 0) return src >>> 0;
  const aS = sa / 255;
  const aD = da / 255;
  const aOut = aS + aD * (1 - aS);
  const sr = src & 255, sg = (src >>> 8) & 255, sb = (src >>> 16) & 255;
  const dr = dst & 255, dg = (dst >>> 8) & 255, db = (dst >>> 16) & 255;
  const r = Math.round((sr * aS + dr * aD * (1 - aS)) / aOut);
  const g = Math.round((sg * aS + dg * aD * (1 - aS)) / aOut);
  const b = Math.round((sb * aS + db * aD * (1 - aS)) / aOut);
  return rgbaKeU32(r, g, b, Math.round(aOut * 255));
}

/** Tulis 1 titik kuas (ukuran 1–16 px, bentuk kotak/bulat) ke buffer Uint32Array. */
export function tulisKuas(buf, w, h, cx, cy, warna, { ukuran = 1, bentuk = 'kotak', timpa = false } = {}) {
  const sz = Math.max(1, Math.min(16, Math.round(ukuran) || 1));
  if (sz === 1) {
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return;
    const i = cy * w + cx;
    buf[i] = timpa ? (warna >>> 0) : gabungPiksel(buf[i], warna);
    return;
  }
  const offset = Math.floor((sz - 1) / 2);
  const r = sz / 2;
  const r2 = r * r;
  for (let dy = 0; dy < sz; dy++) {
    const py = cy - offset + dy;
    if (py < 0 || py >= h) continue;
    for (let dx = 0; dx < sz; dx++) {
      const px = cx - offset + dx;
      if (px < 0 || px >= w) continue;
      if (bentuk === 'bulat') {
        const rx = dx + 0.5 - r;
        const ry = dy + 0.5 - r;
        if (rx * rx + ry * ry > r2 + 0.15) continue;
      }
      const i = py * w + px;
      buf[i] = timpa ? (warna >>> 0) : gabungPiksel(buf[i], warna);
    }
  }
}

/** Algoritma garis Bresenham — menghasilkan array titik piksel [x, y] mulus tanpa celah. */
export function titikGaris(x0, y0, x1, y1) {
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

/** Scanline Flood Fill non-rekursif (mode Contiguous atau Global) — super cepat & aman untuk 512×512. */
export function floodFill(buf, w, h, sx, sy, warnaBaru, { global = false, toleransi = 0 } = {}) {
  const x0 = Math.round(sx), y0 = Math.round(sy);
  if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) return 0;
  const target = buf[y0 * w + x0];
  const ganti = warnaBaru >>> 0;
  if (toleransi <= 0 && target === ganti) return 0;

  let diubah = 0;
  if (global) {
    for (let i = 0; i < w * h; i++) {
      if (cocokWarna(buf[i], target, toleransi)) {
        buf[i] = ganti;
        diubah++;
      }
    }
    return diubah;
  }

  const visited = new Uint8Array(w * h);
  const stack = [x0, y0];
  while (stack.length) {
    const cy = stack.pop();
    let cx = stack.pop();
    const row = cy * w;
    while (cx >= 0 && !visited[row + cx] && cocokWarna(buf[row + cx], target, toleransi)) cx--;
    cx++;
    let spanUp = false, spanDown = false;
    while (cx < w && !visited[row + cx] && cocokWarna(buf[row + cx], target, toleransi)) {
      visited[row + cx] = 1;
      buf[row + cx] = ganti;
      diubah++;
      if (cy > 0) {
        const up = (cy - 1) * w + cx;
        const okUp = !visited[up] && cocokWarna(buf[up], target, toleransi);
        if (!spanUp && okUp) { stack.push(cx, cy - 1); spanUp = true; }
        else if (spanUp && !okUp) spanUp = false;
      }
      if (cy < h - 1) {
        const dn = (cy + 1) * w + cx;
        const okDn = !visited[dn] && cocokWarna(buf[dn], target, toleransi);
        if (!spanDown && okDn) { stack.push(cx, cy + 1); spanDown = true; }
        else if (spanDown && !okDn) spanDown = false;
      }
      cx++;
    }
  }
  return diubah;
}

/** Ganti seluruh piksel `warnaLama` dengan `warnaBaru` pada cel aktif. */
export function gantiWarnaCel(buf, warnaLama, warnaBaru) {
  const lama = warnaLama >>> 0;
  const baru = warnaBaru >>> 0;
  if (lama === baru) return 0;
  let hitung = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === lama) { buf[i] = baru; hitung++; }
  }
  return hitung;
}

/** Komposisi seluruh layer tampak pada frame aktif menjadi satu Uint32Array siap render. */
export function komposisiFrame(proyek, frameIdx = proyek.frameAktif) {
  const out = new Uint32Array(proyek.lebar * proyek.tinggi);
  const frame = proyek.frame[frameIdx] || proyek.frame[0];
  if (!frame) return out;
  for (const l of proyek.layer) {
    if (!l.tampil || l.opacity <= 0) continue;
    const buf = proyek.cels[kunciCel(l.id, frame.id)];
    if (!buf) continue;
    const op = Math.max(0, Math.min(1, l.opacity ?? 1));
    for (let i = 0; i < out.length; i++) {
      let src = buf[i];
      if (!src) continue;
      if (op < 1) {
        const a = Math.round(((src >>> 24) & 255) * op);
        src = ((a << 24) | (src & 0x00ffffff)) >>> 0;
      }
      out[i] = gabungPiksel(out[i], src);
    }
  }
  return out;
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
