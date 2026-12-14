/* Studio Piksel Hara — Mesin Tilemap & Tileset Mode (Fase 6 · P6.2):
   - Ukuran tile 8×8, 16×16, & 32×32 px
   - Ekstraksi otomatis tileset unik (deduplikasi persis) dari kanvas / cel aktif
   - Stempel tile snap-to-grid dengan Flip H / Flip V / Rotasi 90° & Hapus Tile
   - Ekspor Tileset PNG + Tilemap JSON (kompatibel Tiled .tmj / Godot / Phaser) */

import { komposisiFrame, ambilCelAktif } from './mesin.js?v=20261214162420';

export const UKURAN_TILE = Object.freeze([8, 16, 32]);

function kunciBufferTile(buf) {
  /* Hash FNV-1a 64-bit split + perbandingan panjang untuk deduplikasi cepat,
     lalu diverifikasi piksel-per-piksel agar 0% tabrakan. */
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    h1 = Math.imul(h1 ^ v, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (v >>> 16) ^ (i * 2654435761), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16)}_${h2.toString(16)}`;
}

function bufferSama(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function tileKosong(buf) {
  for (let i = 0; i < buf.length; i++) if ((buf[i] >>> 24) > 0) return false;
  return true;
}

/** Ambil 1 kotak tile `ukuran × ukuran` dari buffer `src` pada indeks sel `(tx, ty)`. */
export function potongTileDariBuffer(src, w, h, tx, ty, ukuran) {
  const s = Math.max(4, Math.min(64, Math.round(ukuran) || 16));
  const out = new Uint32Array(s * s);
  const ox = tx * s;
  const oy = ty * s;
  for (let y = 0; y < s; y++) {
    const sy = oy + y;
    if (sy < 0 || sy >= h) continue;
    for (let x = 0; x < s; x++) {
      const sx = ox + x;
      if (sx < 0 || sx >= w) continue;
      out[y * s + x] = src[sy * w + sx];
    }
  }
  return out;
}

/** Transformasikan tile persegi `s × s` sesuai `flipH`, `flipV`, dan `rot` (`0 | 90 | 180 | 270`). */
export function transformasiTile(buf, s, { flipH = false, flipV = false, rot = 0 } = {}) {
  const r = ((Math.round(rot / 90) % 4) + 4) % 4;
  if (!flipH && !flipV && r === 0) return buf;
  const out = new Uint32Array(s * s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const c = buf[y * s + x];
      if (!c) continue;
      let nx = flipH ? (s - 1 - x) : x;
      let ny = flipV ? (s - 1 - y) : y;
      if (r === 1) { const tx = nx; nx = s - 1 - ny; ny = tx; }
      else if (r === 2) { nx = s - 1 - nx; ny = s - 1 - ny; }
      else if (r === 3) { const tx = nx; nx = ny; ny = s - 1 - tx; }
      out[ny * s + nx] = c;
    }
  }
  return out;
}

/** Stempel 1 tile ke buffer `dst` pada sel grid `(tx, ty)` (snap-to-grid). */
export function stempelTileKeBuffer(dst, w, h, tx, ty, tileBuf, ukuran, opsi = {}) {
  const s = Math.max(4, Math.min(64, Math.round(ukuran) || 16));
  const src = transformasiTile(tileBuf, s, opsi);
  const timpaTransparan = opsi.timpaTransparan !== false;
  const ox = tx * s;
  const oy = ty * s;
  for (let y = 0; y < s; y++) {
    const dy = oy + y;
    if (dy < 0 || dy >= h) continue;
    for (let x = 0; x < s; x++) {
      const dx = ox + x;
      if (dx < 0 || dx >= w) continue;
      const c = src[y * s + x];
      if (timpaTransparan || (c >>> 24) > 0) dst[dy * w + dx] = c;
    }
  }
}

/** Hapus 1 sel tile `(tx, ty)` menjadi transparan di buffer `dst`. */
export function hapusTileDiBuffer(dst, w, h, tx, ty, ukuran) {
  const s = Math.max(4, Math.min(64, Math.round(ukuran) || 16));
  const ox = tx * s;
  const oy = ty * s;
  for (let y = 0; y < s; y++) {
    const dy = oy + y;
    if (dy < 0 || dy >= h) continue;
    for (let x = 0; x < s; x++) {
      const dx = ox + x;
      if (dx < 0 || dx >= w) continue;
      dst[dy * w + dx] = 0;
    }
  }
}

/**
 * Ekstrak tileset unik & matriks GID (1-based; 0 = kosong) dari kanvas/cel aktif.
 * Mengembalikan `{ tiles: Array<{ id, data: Uint32Array }>, cols, rows, grid: number[], ukuran }`.
 */
export function ekstrakTilesetDariProyek(proyek, ukuran = 16, { sumber = 'komposisi' } = {}) {
  const s = Math.max(4, Math.min(64, Math.round(ukuran) || 16));
  const buf = sumber === 'cel'
    ? (ambilCelAktif(proyek)?.buf || new Uint32Array(proyek.lebar * proyek.tinggi))
    : komposisiFrame(proyek, proyek.frameAktif);
  const cols = Math.max(1, Math.floor(proyek.lebar / s));
  const rows = Math.max(1, Math.floor(proyek.tinggi / s));

  const tiles = [];
  const buckets = new Map();
  const grid = new Array(cols * rows).fill(0);

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const tb = potongTileDariBuffer(buf, proyek.lebar, proyek.tinggi, tx, ty, s);
      if (tileKosong(tb)) continue;
      const key = kunciBufferTile(tb);
      let list = buckets.get(key);
      let gid = 0;
      if (list) {
        for (const item of list) {
          if (bufferSama(item.data, tb)) { gid = item.id; break; }
        }
      } else {
        list = [];
        buckets.set(key, list);
      }
      if (!gid) {
        gid = tiles.length + 1;
        const entry = { id: gid, data: tb };
        tiles.push(entry);
        list.push(entry);
      }
      grid[ty * cols + tx] = gid;
    }
  }

  return { tiles, cols, rows, grid, ukuran: s };
}

/** Render seluruh `tiles` ke satu `<canvas>` Tileset PNG (grid rapi) siap ekspor. */
export function buatKanvasTileset(tiles, ukuran = 16, { kolom = 0, padding = 0 } = {}) {
  const s = Math.max(4, Math.min(64, Math.round(ukuran) || 16));
  const n = Math.max(1, tiles.length);
  const cols = kolom > 0 ? Math.min(kolom, n) : Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const pad = Math.max(0, Math.min(8, Math.round(padding) || 0));
  const w = cols * s + Math.max(0, cols - 1) * pad;
  const h = rows * s + Math.max(0, rows - 1) * pad;

  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(w, h);
  const u32 = new Uint32Array(img.data.buffer);

  for (let i = 0; i < tiles.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ox = col * (s + pad);
    const oy = row * (s + pad);
    const data = tiles[i].data;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        u32[(oy + y) * w + (ox + x)] = data[y * s + x];
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return { canvas: cv, w, h, cols, rows, tileCount: tiles.length };
}

/** Render 1 tile `Uint32Array` ke data URL PNG (untuk thumbnail UI palet tileset). */
export function tileKeDataUrl(buf, ukuran) {
  const cv = document.createElement('canvas');
  cv.width = ukuran;
  cv.height = ukuran;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(ukuran, ukuran);
  new Uint32Array(img.data.buffer).set(buf);
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}

/**
 * Buat objek JSON Tilemap standar Tiled (`.tmj` / `.json`, kompatibel Godot & Phaser)
 * lengkap dengan multi-layer per layer terlihat di proyek!
 */
export function buatTilemapTiledJson(proyek, ukuran = 16, { namaTileset = 'tileset.png' } = {}) {
  const s = Math.max(4, Math.min(64, Math.round(ukuran) || 16));
  const cols = Math.max(1, Math.floor(proyek.lebar / s));
  const rows = Math.max(1, Math.floor(proyek.tinggi / s));

  const tiles = [];
  const buckets = new Map();
  const layersOut = [];
  const frameObj = proyek.frame[proyek.frameAktif] || proyek.frame[0];

  proyek.layer.forEach((l, idx) => {
    const celKey = `${l.id}:${frameObj.id}`;
    const targetKey = proyek.celLinks?.[celKey] || celKey;
    const buf = proyek.cels[targetKey] || new Uint32Array(proyek.lebar * proyek.tinggi);
    const data = new Array(cols * rows).fill(0);

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const tb = potongTileDariBuffer(buf, proyek.lebar, proyek.tinggi, tx, ty, s);
        if (tileKosong(tb)) continue;
        const key = kunciBufferTile(tb);
        let list = buckets.get(key);
        let gid = 0;
        if (list) {
          for (const item of list) {
            if (bufferSama(item.data, tb)) { gid = item.id; break; }
          }
        } else {
          list = [];
          buckets.set(key, list);
        }
        if (!gid) {
          gid = tiles.length + 1;
          const entry = { id: gid, data: tb };
          tiles.push(entry);
          list.push(entry);
        }
        data[ty * cols + tx] = gid;
      }
    }

    layersOut.push({
      id: idx + 1,
      name: l.nama || `Layer ${idx + 1}`,
      type: 'tilelayer',
      visible: l.terlihat !== false,
      opacity: +(Math.max(0, Math.min(1, l.opasitas ?? 1)).toFixed(3)),
      width: cols,
      height: rows,
      x: 0,
      y: 0,
      data,
    });
  });

  const tsCols = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, tiles.length))));
  const tsRows = Math.max(1, Math.ceil(Math.max(1, tiles.length) / tsCols));

  const json = {
    compressionlevel: -1,
    height: rows,
    width: cols,
    infinite: false,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    tileheight: s,
    tilewidth: s,
    type: 'map',
    version: '1.10',
    tiledversion: '1.10.2',
    nextlayerid: layersOut.length + 1,
    nextobjectid: 1,
    layers: layersOut,
    tilesets: [{
      firstgid: 1,
      name: (proyek.nama || 'hara-tileset').replace(/\.png$/i, ''),
      image: namaTileset,
      imagewidth: tsCols * s,
      imageheight: tsRows * s,
      tilewidth: s,
      tileheight: s,
      tilecount: tiles.length,
      columns: tsCols,
      margin: 0,
      spacing: 0,
    }],
  };

  return { json, tiles, cols: tsCols, rows: tsRows, ukuran: s };
}
