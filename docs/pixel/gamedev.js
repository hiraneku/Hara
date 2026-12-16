/* Studio Piksel Hara — Fase 8: Game-Dev & Smart Assistive Engines
   - P8.1 Auto-Shading (Directional Relighting 360°) berbasis silhouette height map + hue-shift & Bayer dither
   - P8.2 PBR Map Generators (Normal _n.png, Height/Bump, Emission, Specular), Live Light Preview & Normal Brush 8-arah
   - P8.3 Seamless Tile Offset (W/2, H/2), Edge Blender, & Autotile / Wang Tile Generator (16-tile & 47-blob)
   - P8.6 Auto-Background Removal (edge-flood BFS + de-fringe) */

import { rgbaKeU32, u32KeRgba, hexKeU32, rgbKeHsv, hsvKeRgb } from './warna.js?v=20261216024527';
import { luminansiRec709, kunciBufferKePalet } from './finishing.js?v=20261216024527';

const BAYER4 = [
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
];
const bayer4 = (x, y) => (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
const clamp255 = v => Math.max(0, Math.min(255, Math.round(v)));
const clamp01 = v => Math.max(0, Math.min(1, v));

function vektorCahaya3D(sudutDerajat = 225, elevasiDerajat = 48) {
  const az = ((Number(sudutDerajat) || 0) * Math.PI) / 180;
  const el = (Math.max(5, Math.min(89, Number(elevasiDerajat) || 48)) * Math.PI) / 180;
  const c = Math.cos(el);
  return { lx: Math.cos(az) * c, ly: Math.sin(az) * c, lz: Math.sin(el) };
}

function geserNadaHue(u32, delta, hueShift = true) {
  const o = u32KeRgba(u32);
  let { h, s, v } = rgbKeHsv(o.r, o.g, o.b);
  if (delta >= 0) {
    v = Math.min(1, v + (1 - v) * Math.min(1, delta * 1.1) + delta * 0.14);
    if (hueShift) {
      const target = 50; // kuning hangat
      const diff = ((target - h + 540) % 360) - 180;
      h = (h + diff * Math.min(0.28, delta * 0.35) + 360) % 360;
      s = Math.max(0, s * (1 - Math.min(0.32, delta * 0.35)));
    }
  } else {
    const d = -delta;
    v = Math.max(0, v * (1 - Math.min(0.88, d)));
    if (hueShift) {
      const target = 248; // ungu-biru sejuk
      const diff = ((target - h + 540) % 360) - 180;
      h = (h + diff * Math.min(0.32, d * 0.42) + 360) % 360;
      s = Math.min(1, s + (1 - s) * Math.min(0.26, d * 0.3));
    }
  }
  const rgb = hsvKeRgb(h, s, v);
  return rgbaKeU32(rgb.r, rgb.g, rgb.b, o.a);
}

/* ══════════════════ P8.1 — AUTO-SHADING & HEIGHT MAP ══════════════════ */

/** Bangun silhouette height map ternormalisasi [0..1] menggunakan BFS jarak dari tepi siluet. */
export function bangunHeightMap(buf, w, h, { bulat = true, campurLuminansi = 0.25 } = {}) {
  const out = new Float32Array(w * h);
  if (!buf || w < 1 || h < 1) return out;
  const dist = new Int32Array(w * h);
  dist.fill(-1);
  const qx = new Int16Array(w * h);
  const qy = new Int16Array(w * h);
  let head = 0, tail = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (((buf[i] >>> 24) & 255) === 0) {
        dist[i] = 0;
        qx[tail] = x; qy[tail] = y; tail++;
      } else if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        dist[i] = 1;
        qx[tail] = x; qy[tail] = y; tail++;
      }
    }
  }
  let maks = 1;
  while (head < tail) {
    const x = qx[head], y = qy[head];
    head++;
    const dNext = dist[y * w + x] + 1;
    const tet = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
    for (let t = 0; t < 4; t++) {
      const nx = tet[t][0], ny = tet[t][1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (dist[ni] !== -1) continue;
      dist[ni] = dNext;
      if (dNext > maks) maks = dNext;
      qx[tail] = nx; qy[tail] = ny; tail++;
    }
  }

  const mixL = clamp01(campurLuminansi);
  for (let i = 0; i < buf.length; i++) {
    const u = buf[i] >>> 0;
    if (((u >>> 24) & 255) === 0) continue;
    let nd = Math.max(0, Math.min(1, dist[i] / maks));
    if (bulat) nd = Math.sqrt(Math.max(0, 1 - (1 - nd) * (1 - nd))); // profil kubah halus
    if (mixL > 0) {
      const l = luminansiRec709(u & 255, (u >>> 8) & 255, (u >>> 16) & 255) / 255;
      nd = nd * (1 - mixL) + l * mixL;
    }
    out[i] = nd;
  }
  return out;
}

/** Auto-Shading (Directional Relighting 360°): hitung highlight & bayangan otomatis pada sprite. */
export function efekAutoShading(buf, w, h, {
  sudutDerajat = 225,
  elevasi = 45,
  kekuatan = 0.55,
  hueShift = true,
  dither = false,
  paletU32 = null,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const src = buf.slice();
  const hmap = bangunHeightMap(src, w, h, { bulat: true, campurLuminansi: 0.15 });
  const { lx, ly, lz } = vektorCahaya3D(sudutDerajat, elevasi);
  const k = clamp01(kekuatan);
  const slopeScale = 3.2;
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const c = src[i] >>> 0;
      if (((c >>> 24) & 255) === 0) continue;

      const hl = x > 0 ? hmap[i - 1] : 0;
      const hr = x < w - 1 ? hmap[i + 1] : 0;
      const hu = y > 0 ? hmap[i - w] : 0;
      const hd = y < h - 1 ? hmap[i + w] : 0;
      const dx = (hr - hl) * slopeScale;
      const dy = (hd - hu) * slopeScale;
      let nx = -dx, ny = -dy, nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;

      const ndl = nx * lx + ny * ly + nz * lz;
      /* Geser relatif terhadap rata-rata cahaya ambient (~0.55) */
      let shade = (ndl - 0.52) * 1.45 * k;
      if (dither) {
        const q = 0.18;
        const t = bayer4(x, y) - 0.5;
        shade = Math.round((shade + t * q) / q) * q;
      }
      if (Math.abs(shade) < 0.02) continue;
      const baru = geserNadaHue(c, Math.max(-0.82, Math.min(0.72, shade)), hueShift);
      if (baru !== c) { buf[i] = baru; berubah++; }
    }
  }
  if (paletU32 && paletU32.length && berubah > 0) {
    kunciBufferKePalet(buf, paletU32, { mask });
  }
  return berubah;
}

/* ══════════════════ P8.2 — PBR / GAME MAP GENERATORS ══════════════════ */

/** Normal Map Tangent-Space (`_n.png`) untuk Godot, Unity, Phaser, & shader 2D modern. */
export function hasilkanNormalMap(buf, w, h, { kekuatan = 2.6, invertY = false, bulat = true } = {}) {
  const out = new Uint32Array(w * h);
  if (!buf || w < 2 || h < 2) return out;
  const hmap = bangunHeightMap(buf, w, h, { bulat, campurLuminansi: 0.25 });
  const str = Math.max(0.4, Math.min(10, Number(kekuatan) || 2.6));
  const signY = invertY ? -1 : 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = (buf[i] >>> 24) & 255;
      if (a === 0) continue;
      const hl = x > 0 ? hmap[i - 1] : 0;
      const hr = x < w - 1 ? hmap[i + 1] : 0;
      const hu = y > 0 ? hmap[i - w] : 0;
      const hd = y < h - 1 ? hmap[i + w] : 0;
      let nx = (hl - hr) * str;
      let ny = (hu - hd) * str * signY;
      let nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      out[i] = rgbaKeU32(
        clamp255((nx * 0.5 + 0.5) * 255),
        clamp255((ny * 0.5 + 0.5) * 255),
        clamp255((nz * 0.5 + 0.5) * 255),
        a
      );
    }
  }
  return out;
}

/** Height / Bump Map grayscale berdasarkan siluet atau luminansi. */
export function hasilkanHeightMap(buf, w, h, { mode = 'siluet' } = {}) {
  const out = new Uint32Array(w * h);
  if (!buf || w < 1 || h < 1) return out;
  const hmap = mode === 'luminansi'
    ? null
    : bangunHeightMap(buf, w, h, { bulat: true, campurLuminansi: mode === 'campur' ? 0.5 : 0 });
  for (let i = 0; i < buf.length; i++) {
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const v = hmap
      ? clamp255(hmap[i] * 255)
      : clamp255(luminansiRec709(u & 255, (u >>> 8) & 255, (u >>> 16) & 255));
    out[i] = rgbaKeU32(v, v, v, a);
  }
  return out;
}

/** Emission Map: mengekstrak piksel paling terang/bercahaya untuk shader bloom/neon game. */
export function hasilkanEmissionMap(buf, w, h, { ambang = 185, saturasiMin = 0.25 } = {}) {
  const out = new Uint32Array(w * h);
  if (!buf) return out;
  const thr = Math.max(40, Math.min(250, Number(ambang) || 185));
  for (let i = 0; i < buf.length; i++) {
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const r = u & 255, g = (u >>> 8) & 255, b = (u >>> 16) & 255;
    const lum = luminansiRec709(r, g, b);
    const { s } = rgbKeHsv(r, g, b);
    if (lum >= thr || (lum >= thr - 35 && s >= saturasiMin)) {
      out[i] = u;
    } else {
      out[i] = rgbaKeU32(0, 0, 0, a);
    }
  }
  return out;
}

/** Specular / Roughness-Inverted Map: memperkirakan kilap logam/permata dari luminansi & kontras lokal. */
export function hasilkanSpecularMap(buf, w, h, { kontras = 1.3 } = {}) {
  const out = new Uint32Array(w * h);
  if (!buf) return out;
  const k = Math.max(0.5, Math.min(3, Number(kontras) || 1.3));
  for (let i = 0; i < buf.length; i++) {
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const r = u & 255, g = (u >>> 8) & 255, b = (u >>> 16) & 255;
    const lum = luminansiRec709(r, g, b) / 255;
    const spec = clamp255(Math.pow(clamp01((lum - 0.15) * k), 1.35) * 255);
    out[i] = rgbaKeU32(spec, spec, spec, a);
  }
  return out;
}

/** Pratinjau pencahayaan dinamis interaktif (Blinn-Phong) menggabungkan Albedo + Normal Map. */
export function pratinjauCahayaNormal(albedo, normalMap, w, h, {
  sudutDerajat = 225,
  elevasi = 45,
  ambient = 0.28,
  specKekuatan = 0.35,
  specPower = 18,
} = {}) {
  const out = new Uint32Array(w * h);
  if (!albedo || !normalMap) return out;
  const { lx, ly, lz } = vektorCahaya3D(sudutDerajat, elevasi);
  const hx = lx, hy = ly, hz = lz + 1;
  const invH = 1 / Math.hypot(hx, hy, hz);
  const nhx = hx * invH, nhy = hy * invH, nhz = hz * invH;
  const amb = clamp01(ambient);

  for (let i = 0; i < albedo.length; i++) {
    const c = albedo[i] >>> 0;
    const a = (c >>> 24) & 255;
    if (a === 0) continue;
    const nm = normalMap[i] >>> 0;
    let nx = 0, ny = 0, nz = 1;
    if (((nm >>> 24) & 255) > 0) {
      nx = ((nm & 255) / 255) * 2 - 1;
      ny = (((nm >>> 8) & 255) / 255) * 2 - 1;
      nz = (((nm >>> 16) & 255) / 255) * 2 - 1;
      const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
      nx *= inv; ny *= inv; nz *= inv;
    }
    const diff = Math.max(0, nx * lx + ny * ly + nz * lz);
    const spec = Math.pow(Math.max(0, nx * nhx + ny * nhy + nz * nhz), specPower) * specKekuatan;
    const shade = amb + diff * (1 - amb * 0.72);
    const r = clamp255((c & 255) * shade + spec * 255);
    const g = clamp255(((c >>> 8) & 255) * shade + spec * 248);
    const b = clamp255(((c >>> 16) & 255) * shade + spec * 235);
    out[i] = rgbaKeU32(r, g, b, a);
  }
  return out;
}

/** Daftar 9 warna normal map hand-paint (8 arah kompas + tengah datar). */
export const NORMAL_8_ARAH = Object.freeze([
  { id: 'ul', label: '↖', nx: -0.707, ny: -0.707, nz: 0.707, u32: rgbaKeU32(38, 38, 218, 255) },
  { id: 'u',  label: '↑', nx: 0,      ny: -0.85,  nz: 0.527, u32: rgbaKeU32(128, 19, 195, 255) },
  { id: 'ur', label: '↗', nx: 0.707,  ny: -0.707, nz: 0.707, u32: rgbaKeU32(218, 38, 218, 255) },
  { id: 'l',  label: '←', nx: -0.85,  ny: 0,      nz: 0.527, u32: rgbaKeU32(19, 128, 195, 255) },
  { id: 'c',  label: '•', nx: 0,      ny: 0,      nz: 1,     u32: rgbaKeU32(128, 128, 255, 255) },
  { id: 'r',  label: '→', nx: 0.85,   ny: 0,      nz: 0.527, u32: rgbaKeU32(236, 128, 195, 255) },
  { id: 'dl', label: '↙', nx: -0.707, ny: 0.707,  nz: 0.707, u32: rgbaKeU32(38, 218, 218, 255) },
  { id: 'd',  label: '↓', nx: 0,      ny: 0.85,   nz: 0.527, u32: rgbaKeU32(128, 236, 195, 255) },
  { id: 'dr', label: '↘', nx: 0.707,  ny: 0.707,  nz: 0.707, u32: rgbaKeU32(218, 218, 218, 255) },
]);

/* ══════════════════ P8.3 — SEAMLESS TILE & AUTOTILE 16/47 ══════════════════ */

/** Geser buffer secara melingkar (*wrap offset*). Default `(W/2, H/2)` untuk memeriksa sambungan ubin. */
export function offsetSeamless(buf, w, h, dx = Math.floor(w / 2), dy = Math.floor(h / 2)) {
  if (!buf || w < 1 || h < 1) return 0;
  const src = buf.slice();
  const ox = ((Math.round(dx) % w) + w) % w;
  const oy = ((Math.round(dy) % h) + h) % h;
  if (ox === 0 && oy === 0) return 0;
  let berubah = 0;
  for (let y = 0; y < h; y++) {
    const ny = (y + oy) % h;
    for (let x = 0; x < w; x++) {
      const nx = (x + ox) % w;
      const val = src[y * w + x];
      const di = ny * w + nx;
      if (buf[di] !== val) { buf[di] = val; berubah++; }
    }
  }
  return berubah;
}

/** Campurkan tepi kiri↔kanan & atas↔bawah agar tile langsung mulus tanpa garis sambung kasar. */
export function blendingTepiSeamless(buf, w, h, { lebarTepi = Math.max(2, Math.round(Math.min(w, h) * 0.2)), dither = false } = {}) {
  if (!buf || w < 4 || h < 4) return 0;
  const b = Math.max(1, Math.min(Math.floor(Math.min(w, h) / 2), Math.round(lebarTepi)));
  const kerja = buf.slice();
  let berubah = 0;

  const mix = (c1, c2, t, x, y) => {
    if (dither) return t >= bayer4(x, y) ? c2 : c1;
    const a1 = (c1 >>> 24) & 255, a2 = (c2 >>> 24) & 255;
    if (a1 === 0 && a2 === 0) return 0;
    const r = Math.round((c1 & 255) * (1 - t) + (c2 & 255) * t);
    const g = Math.round(((c1 >>> 8) & 255) * (1 - t) + ((c2 >>> 8) & 255) * t);
    const bl = Math.round(((c1 >>> 16) & 255) * (1 - t) + ((c2 >>> 16) & 255) * t);
    const a = Math.round(a1 * (1 - t) + a2 * t);
    return rgbaKeU32(r, g, bl, a);
  };

  /* Blending horizontal di garis sambung x=0 / x=w-1 */
  for (let y = 0; y < h; y++) {
    for (let k = 0; k < b; k++) {
      const t = 0.5 * (1 - k / b); // 0.5 di tepi -> 0 di dalam
      const iL = y * w + k;
      const iR = y * w + (w - 1 - k);
      const cL = kerja[iL], cR = kerja[iR];
      kerja[iL] = mix(cL, cR, t, k, y);
      kerja[iR] = mix(cR, cL, t, w - 1 - k, y);
    }
  }
  /* Blending vertikal di garis sambung y=0 / y=h-1 */
  const kerja2 = kerja.slice();
  for (let x = 0; x < w; x++) {
    for (let k = 0; k < b; k++) {
      const t = 0.5 * (1 - k / b);
      const iT = k * w + x;
      const iB = (h - 1 - k) * w + x;
      const cT = kerja[iT], cB = kerja[iB];
      kerja2[iT] = mix(cT, cB, t, x, k);
      kerja2[iB] = mix(cB, cT, t, x, h - 1 - k);
    }
  }
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] !== kerja2[i]) { buf[i] = kerja2[i]; berubah++; }
  }
  return berubah;
}

/** Daftar bitmask 47-blob kanonik (N=1, NE=2, E=4, SE=8, S=16, SW=32, W=64, NW=128). */
export const BLOB47_MASKS = Object.freeze([
  0, 1, 4, 5, 7, 16, 17, 20, 21, 23, 28, 29, 31, 64, 65, 68,
  69, 71, 80, 81, 84, 85, 87, 92, 93, 95, 112, 113, 116, 117, 119, 124,
  125, 127, 193, 197, 199, 209, 213, 215, 221, 223, 241, 245, 247, 253, 255,
]);

function gambarTileMask(dst, dw, ox, oy, baseTile, tw, th, mask, warnaTepi, tebalTepi) {
  const n = (mask & 1) !== 0, e = (mask & 4) !== 0, s = (mask & 16) !== 0, w = (mask & 64) !== 0;
  const ne = (mask & 2) !== 0, se = (mask & 8) !== 0, sw = (mask & 32) !== 0, nw = (mask & 128) !== 0;
  const tb = Math.max(1, Math.min(Math.floor(Math.min(tw, th) / 3), Math.round(tebalTepi) || 2));

  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      let c = baseTile[y * tw + x] >>> 0;
      const tepiN = !n && y < tb;
      const tepiS = !s && y >= th - tb;
      const tepiW = !w && x < tb;
      const tepiE = !e && x >= tw - tb;
      const sudNW = n && w && !nw && x < tb && y < tb;
      const sudNE = n && e && !ne && x >= tw - tb && y < tb;
      const sudSW = s && w && !sw && x < tb && y >= th - tb;
      const sudSE = s && e && !se && x >= tw - tb && y >= th - tb;
      if (tepiN || tepiS || tepiW || tepiE || sudNW || sudNE || sudSW || sudSE) {
        c = warnaTepi >>> 0;
      }
      dst[(oy + y) * dw + (ox + x)] = c;
    }
  }
}

/** Bangun Atlas Autotile 16-tile (4×4) dari 1 tile dasar + warna pinggiran. */
export function hasilkanAutotile16(baseTile, tw, th, { warnaTepi = hexKeU32('#1a1c2c'), tebalTepi = 2 } = {}) {
  const cols = 4, rows = 4;
  const width = cols * tw, height = rows * th;
  const data = new Uint32Array(width * height);
  for (let idx = 0; idx < 16; idx++) {
    /* Mapping 4-bit cardinal (N,E,S,W) -> mask 8-bit */
    let mask = 0;
    if (idx & 1) mask |= 1;
    if (idx & 2) mask |= 4;
    if (idx & 4) mask |= 16;
    if (idx & 8) mask |= 64;
    // Pada mode 16-tile tidak ada sudut cekung -> anggap diagonal terhubung
    if ((idx & 1) && (idx & 2)) mask |= 2;
    if ((idx & 2) && (idx & 4)) mask |= 8;
    if ((idx & 4) && (idx & 8)) mask |= 32;
    if ((idx & 8) && (idx & 1)) mask |= 128;
    gambarTileMask(data, width, (idx % cols) * tw, Math.floor(idx / cols) * th, baseTile, tw, th, mask, warnaTepi, tebalTepi);
  }
  return { width, height, cols, rows, tileW: tw, tileH: th, jumlah: 16, data };
}

/** Bangun Atlas Autotile 47-Blob RPG (8×6) sesuai standar bitmask Godot/Tiled/RPG. */
export function hasilkanAutotile47(baseTile, tw, th, { warnaTepi = hexKeU32('#1a1c2c'), tebalTepi = 2 } = {}) {
  const cols = 8, rows = 6;
  const width = cols * tw, height = rows * th;
  const data = new Uint32Array(width * height);
  for (let idx = 0; idx < BLOB47_MASKS.length; idx++) {
    gambarTileMask(data, width, (idx % cols) * tw, Math.floor(idx / cols) * th, baseTile, tw, th, BLOB47_MASKS[idx], warnaTepi, tebalTepi);
  }
  return { width, height, cols, rows, tileW: tw, tileH: th, jumlah: 47, masks: BLOB47_MASKS, data };
}

/* ══════════════════ P8.6 — AUTO-BACKGROUND REMOVAL ══════════════════ */

function cocokBg(u, target, tol) {
  if (((u >>> 24) & 255) === 0) return false;
  const r = u & 255, g = (u >>> 8) & 255, b = (u >>> 16) & 255;
  const tr = target & 255, tg = (target >>> 8) & 255, tb = (target >>> 16) & 255;
  return Math.abs(r - tr) <= tol && Math.abs(g - tg) <= tol && Math.abs(b - tb) <= tol;
}

/** Hapus latar belakang sprite secara cerdas (edge-flood BFS dari tepi kanvas + opsi de-fringe). */
export function hapusLatarOtomatis(buf, w, h, {
  toleransi = 18,
  deFringe = true,
  warnaTarget = null,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const tol = Math.max(0, Math.min(120, Number(toleransi) || 18));

  /* Deteksi warna latar dominan dari 4 sudut bila warnaTarget tidak diberikan */
  let bg = warnaTarget !== null ? (warnaTarget >>> 0) : 0;
  if (warnaTarget === null) {
    const sudut = [buf[0], buf[w - 1], buf[(h - 1) * w], buf[h * w - 1]];
    let sr = 0, sg = 0, sb = 0, cnt = 0;
    for (const s of sudut) {
      if (((s >>> 24) & 255) === 0) continue;
      sr += s & 255; sg += (s >>> 8) & 255; sb += (s >>> 16) & 255; cnt++;
    }
    if (!cnt) return 0;
    bg = rgbaKeU32(sr / cnt, sg / cnt, sb / cnt, 255);
  }

  const visited = new Uint8Array(w * h);
  const qx = new Int16Array(w * h);
  const qy = new Int16Array(w * h);
  let head = 0, tail = 0;

  const coba = (x, y) => {
    const i = y * w + x;
    if (visited[i] || (mask && !mask[i])) return;
    if (!cocokBg(buf[i] >>> 0, bg, tol)) return;
    visited[i] = 1;
    qx[tail] = x; qy[tail] = y; tail++;
  };

  for (let x = 0; x < w; x++) { coba(x, 0); coba(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { coba(0, y); coba(w - 1, y); }

  let dihapus = 0;
  while (head < tail) {
    const x = qx[head], y = qy[head];
    head++;
    buf[y * w + x] = 0;
    dihapus++;
    if (x > 0) coba(x - 1, y);
    if (x < w - 1) coba(x + 1, y);
    if (y > 0) coba(x, y - 1);
    if (y < h - 1) coba(x, y + 1);
  }

  /* De-fringe opsional: bersihkan halo tipis 1px yang mirip warna latar di tepi baru */
  if (deFringe && dihapus > 0) {
    const src = buf.slice();
    const tolFr = Math.min(140, tol + 24);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (mask && !mask[i]) continue;
        const u = src[i] >>> 0;
        if (((u >>> 24) & 255) === 0) continue;
        const tepiKosong = (x > 0 && ((src[i - 1] >>> 24) & 255) === 0)
          || (x < w - 1 && ((src[i + 1] >>> 24) & 255) === 0)
          || (y > 0 && ((src[i - w] >>> 24) & 255) === 0)
          || (y < h - 1 && ((src[i + w] >>> 24) & 255) === 0);
        if (tepiKosong && cocokBg(u, bg, tolFr)) {
          buf[i] = 0;
          dihapus++;
        }
      }
    }
  }
  return dihapus;
}
