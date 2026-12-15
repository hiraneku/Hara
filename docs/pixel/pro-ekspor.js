/* Studio Piksel Hara — Fase 9 (P9.3):
   APNG (24-bit RGBA + Alpha Penuh), Upscaler Pixel Art (Scale2x, Scale3x, Eagle, HQ2x, xBR2x),
   Baked CRT/Scanline/Phosphor Shader, Tight Packing MaxRects + 9-Slice,
   Ekspor Tileset .tsx, Aseprite .ase (Encoder/Parser ringkas),
   dan Template Godot (.tres), Unity (.meta), Phaser JSON, CSS Sprite, SVG Pixel. */

import { buatProyekBaru, komposisiFrame, kunciCel } from './mesin.js?v=20261215164910';
import { hitungCrc32 } from './ekspor-industri.js?v=20261215164910';
import { normalisasiMetaProyek } from './pro-animasi.js?v=20261215164910';
import { hexKeU32, u32KeHex } from './warna.js?v=20261215164910';

const getR = u => u & 255;
const getG = u => (u >>> 8) & 255;
const getB = u => (u >>> 16) & 255;
const getA = u => (u >>> 24) & 255;
const rgba = (r, g, b, a) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;

function writeU32BE(arr, off, v) {
  arr[off] = (v >>> 24) & 255;
  arr[off + 1] = (v >>> 16) & 255;
  arr[off + 2] = (v >>> 8) & 255;
  arr[off + 3] = v & 255;
}
function writeU16BE(arr, off, v) {
  arr[off] = (v >>> 8) & 255;
  arr[off + 1] = v & 255;
}
function writeU16LE(arr, off, v) {
  arr[off] = v & 255;
  arr[off + 1] = (v >>> 8) & 255;
}
function writeU32LE(arr, off, v) {
  arr[off] = v & 255;
  arr[off + 1] = (v >>> 8) & 255;
  arr[off + 2] = (v >>> 16) & 255;
  arr[off + 3] = (v >>> 24) & 255;
}

function concatU8(chunks) {
  let len = 0;
  for (const c of chunks) len += c.length;
  const out = new Uint8Array(len);
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

function adler32(bytes) {
  let s1 = 1, s2 = 0;
  for (let i = 0; i < bytes.length; i++) {
    s1 = (s1 + bytes[i]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  return ((s2 << 16) | s1) >>> 0;
}

function zlibStore(raw) {
  const parts = [new Uint8Array([0x78, 0x01])]; // CMF=0x78, FLG=0x01 (no preset dict)
  let pos = 0;
  while (pos < raw.length || pos === 0) {
    const chunkLen = Math.min(65535, raw.length - pos);
    const isLast = pos + chunkLen >= raw.length ? 1 : 0;
    const hdr = new Uint8Array(5);
    hdr[0] = isLast;
    writeU16LE(hdr, 1, chunkLen);
    writeU16LE(hdr, 3, (~chunkLen) & 0xffff);
    parts.push(hdr);
    if (chunkLen > 0) parts.push(raw.subarray(pos, pos + chunkLen));
    pos += chunkLen;
    if (chunkLen === 0) break;
  }
  const ad = new Uint8Array(4);
  writeU32BE(ad, 0, adler32(raw));
  parts.push(ad);
  return concatU8(parts);
}

function pngChunk(type, data) {
  const tBytes = new TextEncoder().encode(type);
  const body = new Uint8Array(4 + data.length);
  body.set(tBytes, 0);
  body.set(data, 4);
  const crc = hitungCrc32(body);
  const out = new Uint8Array(12 + data.length);
  writeU32BE(out, 0, data.length);
  out.set(body, 4);
  writeU32BE(out, 8 + data.length, crc);
  return out;
}

function bufferKeRawScanlines(buf, w, h) {
  const raw = new Uint8Array(h * (1 + w * 4));
  let p = 0;
  for (let y = 0; y < h; y++) {
    raw[p++] = 0; // filter None
    for (let x = 0; x < w; x++) {
      const u = buf[y * w + x];
      raw[p++] = getR(u);
      raw[p++] = getG(u);
      raw[p++] = getB(u);
      raw[p++] = getA(u);
    }
  }
  return raw;
}

function skalaNearest(src, w, h, skala, latarU32 = 0) {
  const sc = Math.max(1, Math.min(16, Math.round(skala) || 1));
  const dw = w * sc, dh = h * sc;
  const out = new Uint32Array(dw * dh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c = src[y * w + x];
      if (latarU32 && getA(c) === 0) c = latarU32;
      for (let sy = 0; sy < sc; sy++) {
        const row = (y * sc + sy) * dw;
        for (let sx = 0; sx < sc; sx++) out[row + x * sc + sx] = c;
      }
    }
  }
  return { data: out, w: dw, h: dh };
}

/* ── P9.3a: Pure APNG Encoder (24-bit RGBA + Alpha Penuh) ── */
export function encodeApngAnimasi(proyek, { skala = 2, latarHex = null, loop = 0 } = {}) {
  const sc = Math.max(1, Math.min(8, Math.round(skala) || 1));
  const latarU32 = latarHex ? hexKeU32(latarHex) : 0;
  const w = proyek.lebar * sc;
  const h = proyek.tinggi * sc;
  const nFrame = Math.max(1, proyek.frame.length);

  const chunks = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])];

  // IHDR
  const ihdr = new Uint8Array(13);
  writeU32BE(ihdr, 0, w);
  writeU32BE(ihdr, 4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  chunks.push(pngChunk('IHDR', ihdr));

  // acTL (animation control)
  const actl = new Uint8Array(8);
  writeU32BE(actl, 0, nFrame);
  writeU32BE(actl, 4, Math.max(0, Math.round(loop) || 0));
  chunks.push(pngChunk('acTL', actl));

  let seq = 0;
  for (let i = 0; i < nFrame; i++) {
    const komp = komposisiFrame(proyek, i);
    const scaled = skalaNearest(komp, proyek.lebar, proyek.tinggi, sc, latarU32);
    const durasi = Math.max(20, Math.min(5000, Math.round(proyek.frame[i]?.durasi || 120)));

    // fcTL
    const fctl = new Uint8Array(26);
    writeU32BE(fctl, 0, seq++);
    writeU32BE(fctl, 4, w);
    writeU32BE(fctl, 8, h);
    writeU32BE(fctl, 12, 0);
    writeU32BE(fctl, 16, 0);
    writeU16BE(fctl, 20, durasi);
    writeU16BE(fctl, 22, 1000);
    fctl[24] = 1; // dispose background
    fctl[25] = 0; // blend source
    chunks.push(pngChunk('fcTL', fctl));

    const zData = zlibStore(bufferKeRawScanlines(scaled.data, w, h));
    if (i === 0) {
      chunks.push(pngChunk('IDAT', zData));
    } else {
      const fdat = new Uint8Array(4 + zData.length);
      writeU32BE(fdat, 0, seq++);
      fdat.set(zData, 4);
      chunks.push(pngChunk('fdAT', fdat));
    }
  }

  chunks.push(pngChunk('IEND', new Uint8Array(0)));
  return concatU8(chunks);
}

/* ── P9.3b: Pixel Art Upscalers (Scale2x, Scale3x, Eagle, HQ2x, xBR2x) ── */
function pxAt(src, w, h, x, y) {
  const cx = Math.max(0, Math.min(w - 1, x));
  const cy = Math.max(0, Math.min(h - 1, y));
  return src[cy * w + cx];
}

function diffRgb(a, b) {
  if (a === b) return 0;
  return Math.abs(getR(a) - getR(b)) + Math.abs(getG(a) - getG(b)) + Math.abs(getB(a) - getB(b)) + Math.abs(getA(a) - getA(b)) * 2;
}

function campur(a, b, t = 0.5) {
  const u = 1 - t;
  return rgba(
    Math.round(getR(a) * u + getR(b) * t),
    Math.round(getG(a) * u + getG(b) * t),
    Math.round(getB(a) * u + getB(b) * t),
    Math.round(getA(a) * u + getA(b) * t),
  );
}

export function skalaScale2x(src, w, h) {
  const dw = w * 2, dh = h * 2;
  const out = new Uint32Array(dw * dh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const P = pxAt(src, w, h, x, y);
      const B = pxAt(src, w, h, x, y - 1);
      const D = pxAt(src, w, h, x - 1, y);
      const F = pxAt(src, w, h, x + 1, y);
      const H = pxAt(src, w, h, x, y + 1);
      let E0 = P, E1 = P, E2 = P, E3 = P;
      if (B !== H && D !== F) {
        E0 = D === B ? D : P;
        E1 = B === F ? F : P;
        E2 = D === H ? D : P;
        E3 = H === F ? F : P;
      }
      const r0 = (y * 2) * dw + x * 2;
      out[r0] = E0; out[r0 + 1] = E1;
      out[r0 + dw] = E2; out[r0 + dw + 1] = E3;
    }
  }
  return { data: out, w: dw, h: dh };
}

export function skalaScale3x(src, w, h) {
  const dw = w * 3, dh = h * 3;
  const out = new Uint32Array(dw * dh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const A = pxAt(src, w, h, x - 1, y - 1), B = pxAt(src, w, h, x, y - 1), C = pxAt(src, w, h, x + 1, y - 1);
      const D = pxAt(src, w, h, x - 1, y),     E = pxAt(src, w, h, x, y),     F = pxAt(src, w, h, x + 1, y);
      const G = pxAt(src, w, h, x - 1, y + 1), H = pxAt(src, w, h, x, y + 1), I = pxAt(src, w, h, x + 1, y + 1);
      const p = [E, E, E, E, E, E, E, E, E];
      if (B !== H && D !== F) {
        p[0] = D === B ? D : E;
        p[1] = (D === B && E !== C) || (B === F && E !== A) ? B : E;
        p[2] = B === F ? F : E;
        p[3] = (D === B && E !== G) || (D === H && E !== A) ? D : E;
        p[5] = (B === F && E !== I) || (H === F && E !== C) ? F : E;
        p[6] = D === H ? D : E;
        p[7] = (D === H && E !== I) || (H === F && E !== G) ? H : E;
        p[8] = H === F ? F : E;
      }
      for (let sy = 0; sy < 3; sy++) {
        for (let sx = 0; sx < 3; sx++) {
          out[(y * 3 + sy) * dw + x * 3 + sx] = p[sy * 3 + sx];
        }
      }
    }
  }
  return { data: out, w: dw, h: dh };
}

export function skalaEagle2x(src, w, h) {
  const dw = w * 2, dh = h * 2;
  const out = new Uint32Array(dw * dh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const S = pxAt(src, w, h, x - 1, y - 1), T = pxAt(src, w, h, x, y - 1), U = pxAt(src, w, h, x + 1, y - 1);
      const V = pxAt(src, w, h, x - 1, y),     C = pxAt(src, w, h, x, y),     W = pxAt(src, w, h, x + 1, y);
      const X = pxAt(src, w, h, x - 1, y + 1), Y = pxAt(src, w, h, x, y + 1), Z = pxAt(src, w, h, x + 1, y + 1);
      const r0 = (y * 2) * dw + x * 2;
      out[r0] = (S === T && S === V) ? S : C;
      out[r0 + 1] = (T === U && U === W) ? U : C;
      out[r0 + dw] = (V === X && X === Y) ? X : C;
      out[r0 + dw + 1] = (W === Z && Y === Z) ? Z : C;
    }
  }
  return { data: out, w: dw, h: dh };
}

export function skalaHq2x(src, w, h) {
  const dw = w * 2, dh = h * 2;
  const out = new Uint32Array(dw * dh);
  const thr = 60;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const P = pxAt(src, w, h, x, y);
      const N = pxAt(src, w, h, x, y - 1);
      const W = pxAt(src, w, h, x - 1, y);
      const E = pxAt(src, w, h, x + 1, y);
      const S = pxAt(src, w, h, x, y + 1);
      const bN = diffRgb(P, N) < thr, bW = diffRgb(P, W) < thr, bE = diffRgb(P, E) < thr, bS = diffRgb(P, S) < thr;
      const r0 = (y * 2) * dw + x * 2;
      out[r0] = (!bN && !bW && diffRgb(N, W) < thr) ? campur(P, campur(N, W), 0.75) : P;
      out[r0 + 1] = (!bN && !bE && diffRgb(N, E) < thr) ? campur(P, campur(N, E), 0.75) : P;
      out[r0 + dw] = (!bS && !bW && diffRgb(S, W) < thr) ? campur(P, campur(S, W), 0.75) : P;
      out[r0 + dw + 1] = (!bS && !bE && diffRgb(S, E) < thr) ? campur(P, campur(S, E), 0.75) : P;
    }
  }
  return { data: out, w: dw, h: dh };
}

export function skalaXbr2x(src, w, h) {
  const dw = w * 2, dh = h * 2;
  const out = new Uint32Array(dw * dh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const e = pxAt(src, w, h, x, y);
      const b = pxAt(src, w, h, x, y - 1), d = pxAt(src, w, h, x - 1, y), f = pxAt(src, w, h, x + 1, y), h0 = pxAt(src, w, h, x, y + 1);
      const a = pxAt(src, w, h, x - 1, y - 1), c = pxAt(src, w, h, x + 1, y - 1);
      const g = pxAt(src, w, h, x - 1, y + 1), i = pxAt(src, w, h, x + 1, y + 1);
      const r0 = (y * 2) * dw + x * 2;
      const diagSE = diffRgb(e, i) + diffRgb(f, h0) * 2 < diffRgb(f, c) + diffRgb(h0, g);
      const diagSW = diffRgb(e, g) + diffRgb(d, h0) * 2 < diffRgb(d, a) + diffRgb(h0, i);
      const diagNE = diffRgb(e, c) + diffRgb(b, f) * 2 < diffRgb(b, a) + diffRgb(f, i);
      const diagNW = diffRgb(e, a) + diffRgb(b, d) * 2 < diffRgb(b, c) + diffRgb(d, g);
      out[r0] = (diagNW && diffRgb(b, d) < diffRgb(e, b)) ? campur(e, diffRgb(e, b) < diffRgb(e, d) ? b : d, 0.65) : e;
      out[r0 + 1] = (diagNE && diffRgb(b, f) < diffRgb(e, b)) ? campur(e, diffRgb(e, b) < diffRgb(e, f) ? b : f, 0.65) : e;
      out[r0 + dw] = (diagSW && diffRgb(d, h0) < diffRgb(e, d)) ? campur(e, diffRgb(e, d) < diffRgb(e, h0) ? d : h0, 0.65) : e;
      out[r0 + dw + 1] = (diagSE && diffRgb(f, h0) < diffRgb(e, f)) ? campur(e, diffRgb(e, f) < diffRgb(e, h0) ? f : h0, 0.65) : e;
    }
  }
  return { data: out, w: dw, h: dh };
}

export function upscaleBuffer(src, w, h, algo = 'scale2x') {
  if (algo === 'scale3x') return skalaScale3x(src, w, h);
  if (algo === 'eagle2x') return skalaEagle2x(src, w, h);
  if (algo === 'hq2x') return skalaHq2x(src, w, h);
  if (algo === 'xbr2x') return skalaXbr2x(src, w, h);
  if (algo === 'hq4x') {
    const pass1 = skalaHq2x(src, w, h);
    return skalaHq2x(pass1.data, pass1.w, pass1.h);
  }
  return skalaScale2x(src, w, h);
}

/* ── P9.3c: Baked CRT / Scanline / Phosphor Shader ── */
export function terapkanEfekCrt(src, w, h, {
  scanline = 0.28,
  phosphor = 0.14,
  vignette = 0.2,
} = {}) {
  const out = new Uint32Array(w * h);
  const sl = Math.max(0, Math.min(0.75, Number(scanline) || 0));
  const ph = Math.max(0, Math.min(0.5, Number(phosphor) || 0));
  const vg = Math.max(0, Math.min(0.7, Number(vignette) || 0));
  const cx = (w - 1) / 2 || 1;
  const cy = (h - 1) / 2 || 1;
  for (let y = 0; y < h; y++) {
    const scanMul = (y & 1) ? (1 - sl) : 1;
    const ny = (y - cy) / cy;
    for (let x = 0; x < w; x++) {
      const p = src[y * w + x];
      if (!p || getA(p) === 0) continue;
      const nx = (x - cx) / cx;
      const vigMul = Math.max(0.25, 1 - (nx * nx + ny * ny) * 0.5 * vg);
      const ch = x % 3;
      const mR = ch === 0 ? 1 + ph : 1 - ph * 0.5;
      const mG = ch === 1 ? 1 + ph : 1 - ph * 0.5;
      const mB = ch === 2 ? 1 + ph : 1 - ph * 0.5;
      const m = scanMul * vigMul;
      out[y * w + x] = rgba(
        Math.min(255, Math.round(getR(p) * m * mR)),
        Math.min(255, Math.round(getG(p) * m * mG)),
        Math.min(255, Math.round(getB(p) * m * mB)),
        getA(p),
      );
    }
  }
  return out;
}

/* ── P9.3d: Tight Packing MaxRects + Trim + 9-Slice Meta ── */
function trimBuffer(buf, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (getA(buf[y * w + x]) > 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0) return { x: 0, y: 0, w: 1, h: 1, data: new Uint32Array(1) };
  const tw = x1 - x0 + 1, th = y1 - y0 + 1;
  const data = new Uint32Array(tw * th);
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) data[y * tw + x] = buf[(y0 + y) * w + (x0 + x)];
  }
  return { x: x0, y: y0, w: tw, h: th, data };
}

export function buatSpriteSheetMaxRects(proyek, {
  padding = 1,
  trim = true,
  skala = 1,
  namaGambar = 'packed.png',
} = {}) {
  normalisasiMetaProyek(proyek);
  const pad = Math.max(0, Math.min(8, Math.round(padding) || 0));
  const sc = Math.max(1, Math.min(8, Math.round(skala) || 1));
  const slug = (proyek.nama || 'sprite').toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'sprite';

  const items = proyek.frame.map((f, i) => {
    const raw = skalaNearest(komposisiFrame(proyek, i), proyek.lebar, proyek.tinggi, sc);
    const tr = trim ? trimBuffer(raw.data, raw.w, raw.h) : { x: 0, y: 0, w: raw.w, h: raw.h, data: raw.data };
    return { idx: i, nama: `${slug}_${i}.png`, durasi: f.durasi || 120, srcW: raw.w, srcH: raw.h, ...tr };
  });

  // Sort by tallest first for tight MaxRects shelf-free packing
  const sorted = [...items].sort((a, b) => (b.h * b.w) - (a.h * a.w));
  const totalArea = sorted.reduce((acc, it) => acc + (it.w + pad) * (it.h + pad), 0);
  let binW = Math.max(...sorted.map(i => i.w + pad * 2), Math.ceil(Math.sqrt(totalArea * 1.15)));
  binW = Math.ceil(binW / 2) * 2;
  let binH = binW;

  const pack = (bw, bh) => {
    const free = [{ x: pad, y: pad, w: bw - pad, h: bh - pad }];
    const placements = [];
    for (const it of sorted) {
      const rw = it.w + pad, rh = it.h + pad;
      let best = null, bestIdx = -1, bestScore = Infinity;
      for (let i = 0; i < free.length; i++) {
        const fr = free[i];
        if (rw <= fr.w && rh <= fr.h) {
          const shortSide = Math.min(fr.w - rw, fr.h - rh);
          if (shortSide < bestScore) { bestScore = shortSide; best = fr; bestIdx = i; }
        }
      }
      if (!best) return null;
      const px = best.x, py = best.y;
      placements.push({ it, x: px, y: py });
      // Split free rect (Guillotine split to right & bottom)
      free.splice(bestIdx, 1);
      if (best.w - rw > 0) free.push({ x: px + rw, y: py, w: best.w - rw, h: rh });
      if (best.h - rh > 0) free.push({ x: px, y: py + rh, w: best.w, h: best.h - rh });
    }
    return placements;
  };

  let packed = null;
  for (let tries = 0; tries < 10; tries++) {
    packed = pack(binW, binH);
    if (packed) break;
    if (binW <= binH) binW = Math.ceil(binW * 1.35);
    else binH = Math.ceil(binH * 1.35);
  }
  if (!packed) { binH = sorted.reduce((a, it) => a + it.h + pad, pad); packed = pack(binW, binH) || []; }

  let realW = 1, realH = 1;
  for (const pl of packed) {
    realW = Math.max(realW, pl.x + pl.it.w + pad);
    realH = Math.max(realH, pl.y + pl.it.h + pad);
  }
  const sheet = new Uint32Array(realW * realH);
  const framesMeta = {};
  for (const pl of packed) {
    const { it, x, y } = pl;
    for (let sy = 0; sy < it.h; sy++) {
      for (let sx = 0; sx < it.w; sx++) sheet[(y + sy) * realW + (x + sx)] = it.data[sy * it.w + sx];
    }
    framesMeta[it.nama] = {
      frame: { x, y, w: it.w, h: it.h },
      rotated: false,
      trimmed: !!trim,
      spriteSourceSize: { x: it.x, y: it.y, w: it.w, h: it.h },
      sourceSize: { w: it.srcW, h: it.srcH },
      duration: it.durasi,
    };
  }
  return {
    data: sheet,
    w: realW,
    h: realH,
    json: {
      frames: framesMeta,
      meta: {
        app: 'Studio Piksel Hara',
        packer: 'MaxRects-BSSF',
        image: namaGambar,
        size: { w: realW, h: realH },
        pivot: { ...proyek.pivot },
        nineSlice: { ...proyek.nineSlice },
        hitboxes: proyek.hitboxes,
        frameTags: (proyek.tags || []).map(t => ({ name: t.nama, from: t.dari, to: t.ke })),
      },
    },
  };
}

/* ── P9.3e: Tiled .tsx & Aseprite .ase Binary Encoder + Ringkas Parser ── */
export function buatTilesetTsx(proyek, tileSize = 16, namaPng = 'tileset.png') {
  const ts = Math.max(4, Math.min(128, Math.round(tileSize) || 16));
  const cols = Math.max(1, Math.floor(proyek.lebar / ts));
  const rows = Math.max(1, Math.floor(proyek.tinggi / ts));
  const count = cols * rows;
  const nama = String(proyek.nama || 'tileset').replace(/[<>&"]/g, '');
  return `<?xml version="1.0" encoding="UTF-8"?>
<tileset version="1.10" tiledversion="1.11.0" name="${nama}" tilewidth="${ts}" tileheight="${ts}" tilecount="${count}" columns="${cols}">
  <image source="${String(namaPng).replace(/[<>&"]/g, '')}" width="${proyek.lebar}" height="${proyek.tinggi}"/>
</tileset>\n`;
}

export function encodeAsepriteFile(proyek) {
  const w = proyek.lebar, h = proyek.tinggi;
  const pixelLayers = proyek.layer.filter(l => !l.jenis || l.jenis === 'pixel');
  const frameChunksList = [];

  for (let fi = 0; fi < proyek.frame.length; fi++) {
    const f = proyek.frame[fi];
    const chunks = [];

    if (fi === 0) {
      for (const l of pixelLayers) {
        const nameBytes = new TextEncoder().encode(String(l.nama || 'Layer'));
        const body = new Uint8Array(16 + 2 + nameBytes.length);
        let p = 0;
        writeU16LE(body, p, l.tampil ? 1 : 0); p += 2; // flags (1=visible)
        writeU16LE(body, p, 0); p += 2; // layer type (normal image)
        writeU16LE(body, p, 0); p += 2; // child level
        writeU16LE(body, p, 0); p += 2; // default w
        writeU16LE(body, p, 0); p += 2; // default h
        writeU16LE(body, p, 0); p += 2; // blend mode (normal)
        body[p++] = Math.round((l.opasitas ?? 1) * 255); // opacity
        p += 3; // reserved
        writeU16LE(body, p, nameBytes.length); p += 2;
        body.set(nameBytes, p);
        const ch = new Uint8Array(6 + body.length);
        writeU32LE(ch, 0, ch.length);
        writeU16LE(ch, 4, 0x2004); // Layer chunk
        ch.set(body, 6);
        chunks.push(ch);
      }
    }

    for (let li = 0; li < pixelLayers.length; li++) {
      const l = pixelLayers[li];
      const rawBuf = proyek.cels[`${l.id}:${f.id}`];
      const rgbaBytes = new Uint8Array(w * h * 4);
      if (rawBuf instanceof Uint32Array) {
        for (let i = 0; i < w * h; i++) {
          rgbaBytes[i * 4] = getR(rawBuf[i]);
          rgbaBytes[i * 4 + 1] = getG(rawBuf[i]);
          rgbaBytes[i * 4 + 2] = getB(rawBuf[i]);
          rgbaBytes[i * 4 + 3] = getA(rawBuf[i]);
        }
      }
      const z = zlibStore(rgbaBytes);
      const body = new Uint8Array(20 + z.length);
      writeU16LE(body, 0, li);
      writeU16LE(body, 2, 0); // x
      writeU16LE(body, 4, 0); // y
      body[6] = 255; // opacity
      writeU16LE(body, 7, 2); // compressed image cel
      writeU16LE(body, 16, w);
      writeU16LE(body, 18, h);
      body.set(z, 20);
      const ch = new Uint8Array(6 + body.length);
      writeU32LE(ch, 0, ch.length);
      writeU16LE(ch, 4, 0x2005); // Cel chunk
      ch.set(body, 6);
      chunks.push(ch);
    }

    const bodyAll = concatU8(chunks);
    const fHdr = new Uint8Array(16 + bodyAll.length);
    writeU32LE(fHdr, 0, fHdr.length);
    writeU16LE(fHdr, 4, 0xF1FA); // frame magic
    writeU16LE(fHdr, 6, chunks.length);
    writeU16LE(fHdr, 8, Math.max(10, Math.min(65535, f.durasi || 120)));
    writeU32LE(fHdr, 12, chunks.length);
    fHdr.set(bodyAll, 16);
    frameChunksList.push(fHdr);
  }

  const allFrames = concatU8(frameChunksList);
  const header = new Uint8Array(128);
  writeU32LE(header, 0, 128 + allFrames.length);
  writeU16LE(header, 4, 0xA5E0); // Aseprite magic
  writeU16LE(header, 6, proyek.frame.length);
  writeU16LE(header, 8, w);
  writeU16LE(header, 10, h);
  writeU16LE(header, 12, 32); // color depth RGBA
  writeU32LE(header, 14, 1); // flags: layer opacity valid
  writeU16LE(header, 18, proyek.frame[0]?.durasi || 120);
  writeU16LE(header, 32, 1); // pixel width ratio
  header[33] = 1; // pixel height ratio
  return concatU8([header, allFrames]);
}

export function parseAsepriteRingkas(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8.length < 128) throw new Error('Berkas .ase terlalu pendek');
  const magic = u8[4] | (u8[5] << 8);
  if (magic !== 0xA5E0) throw new Error('Header magic .ase tidak valid');
  const frames = u8[6] | (u8[7] << 8);
  const width = u8[8] | (u8[9] << 8);
  const height = u8[10] | (u8[11] << 8);
  const depth = u8[12] | (u8[13] << 8);
  return { valid: true, frames, width, height, depth };
}

function readU16LE(u8, off) { return u8[off] | (u8[off + 1] << 8); }
function readI16LE(u8, off) { const v = readU16LE(u8, off); return v >= 0x8000 ? v - 0x10000 : v; }
function readU32LE(u8, off) { return (u8[off] | (u8[off + 1] << 8) | (u8[off + 2] << 16) | (u8[off + 3] << 24)) >>> 0; }

function zlibInflateStored(z) {
  // Fast pure-JS decoder for zlib stored blocks (used by encodeAsepriteFile)
  if (z.length < 6) throw new Error('Data zlib korup');
  let p = 2; // skip CMF, FLG
  const parts = [];
  while (p < z.length - 4) {
    const bHdr = z[p++];
    const bType = (bHdr >>> 1) & 3;
    if (bType !== 0) return null; // compressed block — delegate to DecompressionStream
    if (p + 4 > z.length) throw new Error('Blok zlib terpotong');
    const len = readU16LE(z, p);
    p += 4; // skip len + nlen
    if (p + len > z.length) throw new Error('Panjang blok zlib tidak valid');
    parts.push(z.subarray(p, p + len));
    p += len;
    if (bHdr & 1) break;
  }
  return concatU8(parts);
}

async function zlibInflateAsync(zBytes) {
  const stored = zlibInflateStored(zBytes);
  if (stored) return stored;
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate');
    const writer = ds.writable.getWriter();
    await writer.write(zBytes);
    await writer.close();
    const out = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(out);
  }
  throw new Error('Kompresi zlib deflate tidak didukung di lingkungan ini');
}

/** Fase 10: Impor penuh Aseprite `.ase` (RGBA 32-bit raw & compressed) menjadi proyek Studio Piksel siap edit. */
export async function parseAsepritePenuh(bytes, namaDefault = 'Impor Aseprite') {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const info = parseAsepriteRingkas(u8);
  if (info.depth !== 32) {
    throw new Error(`Baru mendukung warna RGBA 32-bit (ditemukan ${info.depth}-bit)`);
  }
  const proyek = buatProyekBaru({
    nama: String(namaDefault || 'Impor Aseprite').replace(/\.(ase|aseprite)$/i, '').slice(0, 48) || 'Impor Aseprite',
    lebar: info.width,
    tinggi: info.height,
  });
  const layers = [];
  const frames = [];
  const cels = {};
  const td = new TextDecoder();

  let pos = 128;
  for (let fi = 0; fi < info.frames && pos + 16 <= u8.length; fi++) {
    const fSize = readU32LE(u8, pos);
    const fMagic = readU16LE(u8, pos + 4);
    if (fMagic !== 0xF1FA || fSize < 16) break;
    const oldChunks = readU16LE(u8, pos + 6);
    const fDur = readU16LE(u8, pos + 8) || 120;
    const newChunks = readU32LE(u8, pos + 12);
    const nChunks = newChunks || oldChunks;
    const fId = `F${fi + 1}`;
    frames.push({ id: fId, durasi: Math.max(20, Math.min(5000, fDur)) });

    let cp = pos + 16;
    const fEnd = Math.min(u8.length, pos + fSize);
    for (let ci = 0; ci < nChunks && cp + 6 <= fEnd; ci++) {
      const cSize = readU32LE(u8, cp);
      const cType = readU16LE(u8, cp + 4);
      if (cSize < 6 || cp + cSize > fEnd) break;
      const body = u8.subarray(cp + 6, cp + cSize);

      if (cType === 0x2004 && body.length >= 18) {
        const flags = readU16LE(body, 0);
        const opacityByte = body[12];
        const nameLen = readU16LE(body, 16);
        const nama = td.decode(body.subarray(18, Math.min(body.length, 18 + nameLen))) || `Layer ${layers.length + 1}`;
        layers.push({
          id: `L${layers.length + 1}`,
          nama,
          tampil: !!(flags & 1),
          kunci: false,
          opacity: Math.max(0, Math.min(1, (opacityByte || 255) / 255)),
          blend: 'normal',
          alphaLock: false,
          clipping: false,
          jenis: 'pixel',
        });
      } else if (cType === 0x2005 && body.length >= 20) {
        const layerIdx = readU16LE(body, 0);
        const ox = readI16LE(body, 2);
        const oy = readI16LE(body, 4);
        const celOp = (body[6] ?? 255) / 255;
        const celType = readU16LE(body, 7);
        const cw = readU16LE(body, 16);
        const ch = readU16LE(body, 18);
        let raw = null;
        if (celType === 0) raw = body.subarray(20, 20 + cw * ch * 4);
        else if (celType === 2) raw = await zlibInflateAsync(body.subarray(20));

        if (raw && raw.length >= cw * ch * 4) {
          const lId = layers[layerIdx]?.id || `L${layerIdx + 1}`;
          const buf = new Uint32Array(info.width * info.height);
          for (let y = 0; y < ch; y++) {
            const dy = oy + y;
            if (dy < 0 || dy >= info.height) continue;
            for (let x = 0; x < cw; x++) {
              const dx = ox + x;
              if (dx < 0 || dx >= info.width) continue;
              const si = (y * cw + x) * 4;
              const a = Math.round(raw[si + 3] * celOp);
              if (a > 0) buf[dy * info.width + dx] = rgba(raw[si], raw[si + 1], raw[si + 2], a);
            }
          }
          cels[kunciCel(lId, fId)] = buf;
        }
      }
      cp += cSize;
    }
    pos += fSize;
  }

  if (layers.length) proyek.layer = layers;
  if (frames.length) proyek.frame = frames;
  proyek.cels = cels;
  const k0 = kunciCel(proyek.layer[0].id, proyek.frame[0].id);
  if (!proyek.cels[k0]) proyek.cels[k0] = new Uint32Array(info.width * info.height);
  proyek.layerAktif = 0;
  proyek.frameAktif = 0;
  return proyek;
}

/* ── P9.3f: Template Engine (Godot .tres, Unity .meta, Phaser JSON, CSS, SVG) ── */
export function buatTemplateGodotTres(proyek, { namaPng = 'sprite.png', sheetObj = null } = {}) {
  const fps = Math.max(1, Math.round(1000 / Math.max(20, proyek.frame[0]?.durasi || 120)));
  const slug = (proyek.nama || 'sprite').replace(/"/g, '');
  const list = sheetObj ? Object.values(sheetObj.json.frames) : proyek.frame.map((_, i) => ({ frame: { x: i * proyek.lebar, y: 0, w: proyek.lebar, h: proyek.tinggi } }));
  const sub = list.map((it, i) => `[sub_resource type="AtlasTexture" id="Atlas_${i}"]
atlas = ExtResource("1_tex")
region = Rect2(${it.frame.x}, ${it.frame.y}, ${it.frame.w}, ${it.frame.h})`).join('\n\n');
  const refs = list.map((_, i) => `{\n"duration": 1.0,\n"texture": SubResource("Atlas_${i}")\n}`).join(', ');
  return `[gd_resource type="SpriteFrames" load_steps=${list.length + 2} format=3]

[ext_resource type="Texture2D" path="res://${namaPng}" id="1_tex"]

${sub}

[resource]
animations = [{
"frames": [${refs}],
"loop": true,
"name": &"${slug}",
"speed": ${fps}.0
}]\n`;
}

export function buatTemplateUnityMeta(proyek, { sheetObj = null } = {}) {
  normalisasiMetaProyek(proyek);
  const pivX = (proyek.pivot.x / Math.max(1, proyek.lebar)).toFixed(4);
  const pivY = (1 - proyek.pivot.y / Math.max(1, proyek.tinggi)).toFixed(4);
  const sprites = sheetObj
    ? Object.entries(sheetObj.json.frames).map(([k, v], i) => `      - serializedVersion: 2
        name: ${k.replace(/\.png$/, '')}
        rect: {x: ${v.frame.x}, y: ${v.frame.y}, width: ${v.frame.w}, height: ${v.frame.h}}
        alignment: 9
        pivot: {x: ${pivX}, y: ${pivY}}
        border: {x: ${proyek.nineSlice.l}, y: ${proyek.nineSlice.b}, z: ${proyek.nineSlice.r}, w: ${proyek.nineSlice.t}}
        internalID: ${100000 + i}`).join('\n')
    : '';
  return `fileFormatVersion: 2
TextureImporter:
  filterMode: 0
  textureCompression: 0
  spriteMode: 2
  spritePixelsToUnits: 16
  spriteSheet:
    sprites:
${sprites}
`;
}

export function buatTemplatePhaserJson(proyek, { namaPng = 'sprite.png', sheetObj = null } = {}) {
  const frames = sheetObj ? sheetObj.json.frames : {};
  return JSON.stringify({
    textures: [{
      image: namaPng,
      format: 'RGBA8888',
      size: sheetObj ? { w: sheetObj.w, h: sheetObj.h } : { w: proyek.lebar, h: proyek.tinggi },
      scale: 1,
      frames: Object.entries(frames).map(([filename, v]) => ({ filename, ...v })),
    }],
    meta: { app: 'Studio Piksel Hara', tags: proyek.tags || [] },
  }, null, 2);
}

export function buatTemplateCssSprite(proyek, { namaPng = 'sprite.png', skala = 2 } = {}) {
  const w = proyek.lebar * skala, h = proyek.tinggi * skala;
  const n = Math.max(1, proyek.frame.length);
  const totalMs = proyek.frame.reduce((a, f) => a + (f.durasi || 120), 0);
  const cls = (proyek.nama || 'hara-sprite').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `.${cls} {
  width: ${w}px;
  height: ${h}px;
  background: url('${namaPng}') 0 0 / ${w * n}px ${h}px no-repeat;
  image-rendering: pixelated;
  animation: ${cls}-play ${totalMs}ms steps(${n}) infinite;
}
@keyframes ${cls}-play {
  from { background-position: 0 0; }
  to { background-position: -${w * n}px 0; }
}\n`;
}

export function buatTemplateSvgPixel(buf, w, h, { skala = 1 } = {}) {
  const rects = [];
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const c = buf[y * w + x];
      if (!c || getA(c) === 0) { x++; continue; }
      let len = 1;
      while (x + len < w && buf[y * w + x + len] === c) len++;
      const hex = u32KeHex(c, false);
      const op = getA(c) < 255 ? ` fill-opacity="${(getA(c) / 255).toFixed(2)}"` : '';
      rects.push(`<rect x="${x * skala}" y="${y * skala}" width="${len * skala}" height="${skala}" fill="${hex}"${op}/>`);
      x += len;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w * skala} ${h * skala}" width="${w * skala}" height="${h * skala}" shape-rendering="crispEdges">\n${rects.join('\n')}\n</svg>\n`;
}
