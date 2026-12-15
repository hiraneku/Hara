/* Studio Piksel Hara — Mesin Teks Piksel Tajam (Fase 6 · P6.1):
   3 Font Bitmap Murni (100% bebas anti-aliasing/blur, 0 dependensi eksternal):
   - mini3x5  : 3×5 Mini (super kompak untuk sprite 16×16 / 32×32)
   - retro5x7 : 5×7 Retro (klasik GameBoy/NES, tajam & mudah dibaca)
   - arcade8x8: 8×8 Arcade (tebal bergaya 8-bit)
   Mendukung multi-baris, skala 1×–4×, jarak huruf/baris, perataan kiri/tengah/kanan,
   auto-outline 1px (4/8-arah), dan drop shadow 1px. */

import { hexKeU32 } from './warna.js?v=20261215084641';

export const FONT_PIKSEL = Object.freeze([
  { id: 'mini3x5', nama: '3×5 Mini', gw: 3, gh: 5 },
  { id: 'retro5x7', nama: '5×7 Retro', gw: 5, gh: 7 },
  { id: 'arcade8x8', nama: '8×8 Arcade', gw: 8, gh: 8 },
]);

/* ── Font 1: 3×5 Mini (setiap baris 3 bit, MSB kiri) ── */
const GLIF_3X5 = {
  ' ': [0, 0, 0, 0, 0],
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6],
  E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5],
  I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7],
  M: [5, 7, 5, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2], P: [6, 5, 6, 4, 4],
  Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 5, 7, 5], X: [5, 5, 2, 5, 5],
  Y: [5, 5, 2, 2, 2], Z: [7, 1, 2, 4, 7],
  '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [6, 1, 2, 4, 7], '3': [6, 1, 2, 1, 6],
  '4': [5, 5, 7, 1, 1], '5': [7, 4, 6, 1, 6], '6': [3, 4, 7, 5, 7], '7': [7, 1, 2, 2, 2],
  '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 6],
  '!': [2, 2, 2, 0, 2], '?': [6, 1, 2, 0, 2], '.': [0, 0, 0, 0, 2], ',': [0, 0, 0, 2, 4],
  ':': [0, 2, 0, 2, 0], '-': [0, 0, 7, 0, 0], '+': [0, 2, 7, 2, 0], '=': [0, 7, 0, 7, 0],
  '/': [1, 1, 2, 4, 4], '(': [2, 4, 4, 4, 2], ')': [2, 1, 1, 1, 2], '\'': [2, 2, 0, 0, 0],
  '"': [5, 5, 0, 0, 0], '_': [0, 0, 0, 0, 7], '#': [5, 7, 5, 7, 5], '%': [5, 1, 2, 4, 5],
  '*': [0, 5, 2, 5, 0], '&': [2, 5, 2, 5, 3], '@': [2, 5, 7, 4, 3],
};

/* ── Font 2: 5×7 Retro (setiap baris 5 bit, MSB kiri) ── */
const GLIF_5X7 = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [28, 18, 17, 17, 17, 18, 28],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],      J: [7, 2, 2, 2, 18, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],   T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],     Z: [31, 1, 2, 4, 8, 16, 31],
  a: [0, 0, 14, 1, 15, 17, 15],    b: [16, 16, 30, 17, 17, 17, 30],
  c: [0, 0, 14, 16, 16, 17, 14],   d: [1, 1, 15, 17, 17, 17, 15],
  e: [0, 0, 14, 17, 31, 16, 14],   f: [6, 9, 8, 28, 8, 8, 8],
  g: [0, 15, 17, 17, 15, 1, 14],   h: [16, 16, 30, 17, 17, 17, 17],
  i: [4, 0, 12, 4, 4, 4, 14],      j: [2, 0, 6, 2, 2, 18, 12],
  k: [16, 16, 18, 20, 24, 20, 18], l: [12, 4, 4, 4, 4, 4, 14],
  m: [0, 0, 26, 21, 21, 21, 17],   n: [0, 0, 30, 17, 17, 17, 17],
  o: [0, 0, 14, 17, 17, 17, 14],   p: [0, 30, 17, 17, 30, 16, 16],
  q: [0, 15, 17, 17, 15, 1, 1],    r: [0, 0, 22, 25, 16, 16, 16],
  s: [0, 0, 15, 16, 14, 1, 30],    t: [8, 8, 28, 8, 8, 9, 6],
  u: [0, 0, 17, 17, 17, 19, 13],   v: [0, 0, 17, 17, 17, 10, 4],
  w: [0, 0, 17, 17, 21, 21, 10],   x: [0, 0, 17, 10, 4, 10, 17],
  y: [0, 17, 17, 17, 15, 1, 14],   z: [0, 0, 31, 2, 4, 8, 31],
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],    '3': [14, 17, 1, 6, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],     '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],   '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  '!': [4, 4, 4, 4, 4, 0, 4],        '?': [14, 17, 1, 2, 4, 0, 4],
  '.': [0, 0, 0, 0, 0, 12, 12],      ',': [0, 0, 0, 0, 4, 4, 8],
  ':': [0, 12, 12, 0, 12, 12, 0],    ';': [0, 4, 4, 0, 4, 4, 8],
  '-': [0, 0, 0, 31, 0, 0, 0],       '+': [0, 4, 4, 31, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0],      '/': [1, 1, 2, 4, 8, 16, 16],
  '(': [2, 4, 8, 8, 8, 4, 2],        ')': [8, 4, 2, 2, 2, 4, 8],
  '[': [14, 8, 8, 8, 8, 8, 14],      ']': [14, 2, 2, 2, 2, 2, 14],
  '\'': [4, 4, 8, 0, 0, 0, 0],       '"': [10, 10, 0, 0, 0, 0, 0],
  '_': [0, 0, 0, 0, 0, 0, 31],       '#': [10, 10, 31, 10, 31, 10, 10],
  '%': [25, 25, 2, 4, 8, 19, 19],    '*': [0, 17, 10, 31, 10, 17, 0],
  '&': [12, 18, 20, 8, 21, 18, 13],  '@': [14, 17, 23, 21, 23, 16, 14],
  '<': [2, 4, 8, 16, 8, 4, 2],       '>': [8, 4, 2, 1, 2, 4, 8],
  '~': [0, 0, 10, 21, 0, 0, 0],      '$': [4, 15, 20, 14, 5, 30, 4],
};

/* ── Font 3: 8×8 Arcade Bold (tebal 2px stroke horizontal bergaya 8-bit) ── */
function buatGlifArcade8x8(ch) {
  const up = ch.toUpperCase();
  const g5 = GLIF_5X7[up] || GLIF_5X7[ch] || GLIF_5X7['?'];
  const rows = new Array(8).fill(0);
  /* Lebarkan stroke horizontal 1px (bold arcade) dan pusatkan pada kanvas 8×8 */
  for (let r = 0; r < 7; r++) {
    const bits = g5[r] || 0;
    let out = 0;
    for (let c = 0; c < 5; c++) {
      if ((bits >>> (4 - c)) & 1) {
        const dst = 7 - (c + 1);
        out |= (1 << dst);
        if (dst > 0) out |= (1 << (dst - 1));
      }
    }
    rows[r] = out & 0xff;
  }
  return rows;
}

import { ambilFontKustom } from './pro-pipeline.js?v=20261215084641';

const CACHE_ARCADE = new Map();
function ambilGlif(fontId, ch) {
  const fk = ambilFontKustom(fontId);
  if (fk) {
    const up = ch.toUpperCase();
    const rows = fk.glifs[ch] || fk.glifs[up] || fk.glifs['?'] || new Array(fk.gh).fill(0);
    return { rows, gw: fk.gw, gh: fk.gh };
  }
  if (fontId === 'mini3x5') {
    const up = ch.toUpperCase();
    return { rows: GLIF_3X5[up] || GLIF_3X5[ch] || GLIF_3X5['?'], gw: 3, gh: 5 };
  }
  if (fontId === 'arcade8x8') {
    if (!CACHE_ARCADE.has(ch)) CACHE_ARCADE.set(ch, buatGlifArcade8x8(ch));
    return { rows: CACHE_ARCADE.get(ch), gw: 8, gh: 8 };
  }
  return { rows: GLIF_5X7[ch] || GLIF_5X7[ch.toUpperCase()] || GLIF_5X7['?'], gw: 5, gh: 7 };
}

/**
 * Render string (boleh multi-baris) ke fragmen piksel tajam `{ data: Uint32Array, w, h }`.
 * 100% bebas anti-aliasing, mendukung skala 1×–4×, jarak huruf/baris, perataan,
 * auto-outline 1px (4-arah / 8-arah), dan drop shadow 1px.
 */
export function renderTeksKeFragmen(teks, {
  font = 'retro5x7',
  warnaU32 = 0xffffffff,
  skala = 1,
  jarakHuruf = 1,
  jarakBaris = 2,
  rata = 'kiri', // 'kiri' | 'tengah' | 'kanan'
  outline = false,
  outlineMode = 4, // 4 | 8
  warnaOutlineU32 = 0xff111111,
  bayangan = false,
  warnaBayanganU32 = 0xaa000000,
} = {}) {
  const str = String(teks || '').replace(/\r\n?/g, '\n');
  const meta = FONT_PIKSEL.find(f => f.id === font) || ambilFontKustom(font) || FONT_PIKSEL[1];
  const sc = Math.max(1, Math.min(4, Math.round(skala) || 1));
  const spX = Math.max(0, Math.min(6, Math.round(jarakHuruf)));
  const spY = Math.max(0, Math.min(8, Math.round(jarakBaris)));
  const baris = str.split('\n');

  const gw = meta.gw;
  const gh = meta.gh;
  const stepX = gw + spX;
  const stepY = gh + spY;

  const lebarBaris = baris.map(b => (b.length ? b.length * gw + (b.length - 1) * spX : 0));
  const rawW = Math.max(1, ...lebarBaris);
  const rawH = Math.max(1, baris.length * gh + (baris.length - 1) * spY);

  /* Buffer bitmap 1-bit ukuran mentah, lalu diskalakan nearest-neighbor */
  const padL = outline ? 1 : 0;
  const padR = (outline ? 1 : 0) + (bayangan ? 1 : 0);
  const padT = outline ? 1 : 0;
  const padB = (outline ? 1 : 0) + (bayangan ? 1 : 0);

  const bw = rawW * sc + padL + padR;
  const bh = rawH * sc + padT + padB;
  const mask = new Uint8Array(bw * bh);

  for (let bi = 0; bi < baris.length; bi++) {
    const line = baris[bi];
    const lw = lebarBaris[bi];
    let oxRaw = 0;
    if (rata === 'tengah') oxRaw = Math.floor((rawW - lw) / 2);
    else if (rata === 'kanan') oxRaw = rawW - lw;
    const oyRaw = bi * stepY;

    for (let ci = 0; ci < line.length; ci++) {
      const { rows } = ambilGlif(meta.id, line[ci]);
      const gx = oxRaw + ci * stepX;
      for (let r = 0; r < gh; r++) {
        const bits = rows[r] || 0;
        for (let c = 0; c < gw; c++) {
          if (!((bits >>> (gw - 1 - c)) & 1)) continue;
          const px0 = padL + (gx + c) * sc;
          const py0 = padT + (oyRaw + r) * sc;
          for (let sy = 0; sy < sc; sy++) {
            const rowIdx = (py0 + sy) * bw + px0;
            for (let sx = 0; sx < sc; sx++) mask[rowIdx + sx] = 1;
          }
        }
      }
    }
  }

  const out = new Uint32Array(bw * bh);

  /* 1. Bayangan (1px kanan-bawah) */
  if (bayangan) {
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (!mask[y * bw + x]) continue;
        const sx = x + 1, sy = y + 1;
        if (sx < bw && sy < bh && !mask[sy * bw + sx]) out[sy * bw + sx] = warnaBayanganU32 >>> 0;
      }
    }
  }

  /* 2. Auto-Outline (4-arah atau 8-arah) */
  if (outline) {
    const dirs = outlineMode === 8
      ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
      : [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        if (mask[y * bw + x]) continue;
        for (let d = 0; d < dirs.length; d++) {
          const nx = x + dirs[d][0], ny = y + dirs[d][1];
          if (nx >= 0 && ny >= 0 && nx < bw && ny < bh && mask[ny * bw + nx]) {
            out[y * bw + x] = warnaOutlineU32 >>> 0;
            break;
          }
        }
      }
    }
  }

  /* 3. Isi Teks utama */
  const cTeks = warnaU32 >>> 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) out[i] = cTeks;
  }

  return { data: out, w: bw, h: bh };
}

/** Helper cepat dari HEX string untuk UI. */
export function renderTeksDariHex(teks, opts = {}) {
  return renderTeksKeFragmen(teks, {
    ...opts,
    warnaU32: opts.warnaHex ? hexKeU32(opts.warnaHex) : (opts.warnaU32 ?? 0xffffffff),
    warnaOutlineU32: opts.outlineHex ? hexKeU32(opts.outlineHex) : (opts.warnaOutlineU32 ?? 0xff111111),
  });
}
