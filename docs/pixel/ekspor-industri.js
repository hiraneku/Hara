/* Studio Piksel Hara — Mesin Ekspor Industri 100% Offline (Fase 5):
   - P5.1a Animated GIF Encoder (GIF89a + LZW standar, 255 warna + transparansi, delay per frame)
   - P5.1b Sprite Sheet (Horizontal / Vertical / Grid) + JSON Atlas (Aseprite / Phaser / Godot / Unity)
   - P5.1c Arsip ZIP Per-Frame (Store ZIP + CRC-32 IEEE murni tanpa dependensi)
   - P5.1d Format proyek portabel `.harapx` (serialisasi & deserialisasi base64 penuh) */

import { buatProyekBaru, komposisiFrame, normalisasiLayer, kunciCel } from './mesin.js?v=20261215152734';
import { hexKeU32 } from './warna.js?v=20261215152734';

/* ══════════════ UTILITAS BINER & BASE64 ══════════════ */

function u8KeBase64(bytes) {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

function base64KeU8(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function rentangFrameUntukTag(proyek, tagId = '') {
  const maks = Math.max(0, (proyek.frame?.length || 1) - 1);
  if (tagId && Array.isArray(proyek.tags)) {
    const tg = proyek.tags.find(t => t.id === tagId);
    if (tg) {
      const a = Math.max(0, Math.min(maks, tg.dari));
      const b = Math.max(a, Math.min(maks, tg.ke));
      const idx = [];
      for (let i = a; i <= b; i++) idx.push(i);
      return idx;
    }
  }
  const idx = [];
  for (let i = 0; i <= maks; i++) idx.push(i);
  return idx;
}

/** Skala nearest-neighbor buffer Uint32Array sebesar integer `skala` (opsional timpa latar solid). */
function skalaBufferFrame(buf, w, h, skala = 1, latarU32 = 0) {
  const sc = Math.max(1, Math.min(16, Math.round(skala) || 1));
  const ow = w * sc;
  const oh = h * sc;
  const out = new Uint32Array(ow * oh);
  const adaLatar = (latarU32 >>> 24) > 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c = buf[y * w + x];
      const a = (c >>> 24) & 255;
      if (a === 0) {
        c = adaLatar ? latarU32 : 0;
      } else if (adaLatar && a < 255) {
        const sr = c & 255, sg = (c >>> 8) & 255, sb = (c >>> 16) & 255;
        const dr = latarU32 & 255, dg = (latarU32 >>> 8) & 255, db = (latarU32 >>> 16) & 255;
        const t = a / 255;
        const r = Math.round(sr * t + dr * (1 - t));
        const g = Math.round(sg * t + dg * (1 - t));
        const b = Math.round(sb * t + db * (1 - t));
        c = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      }
      if (!c) continue;
      for (let sy = 0; sy < sc; sy++) {
        const row = (y * sc + sy) * ow + x * sc;
        for (let sx = 0; sx < sc; sx++) out[row + sx] = c;
      }
    }
  }
  return { data: out, w: ow, h: oh };
}

/* ══════════════ P5.1a: ANIMATED GIF89a + LZW ENCODER (100% OFFLINE) ══════════════ */

/** Bangun tabel warna global GIF (indeks 0 dicadangkan untuk transparan, 1..255 untuk warna RGB). */
function bangunPaletGif(daftarBuffer) {
  const freq = new Map();
  for (const buf of daftarBuffer) {
    for (let i = 0; i < buf.length; i++) {
      const c = buf[i];
      if (((c >>> 24) & 255) < 128) continue;
      const rgb = c & 0x00ffffff;
      freq.set(rgb, (freq.get(rgb) || 0) + 1);
    }
  }

  let warnaUnik = [...freq.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]);
  if (warnaUnik.length > 255) warnaUnik = warnaUnik.slice(0, 255);

  /* Ukuran tabel harus pangkat 2 (minimal 4 agar minCodeSize >= 2) */
  let bitSize = 2;
  while ((1 << bitSize) < warnaUnik.length + 1 && bitSize < 8) bitSize++;
  const tableLen = 1 << bitSize;
  const palette = new Uint8Array(tableLen * 3);
  const exactMap = new Map();

  for (let i = 0; i < warnaUnik.length; i++) {
    const rgb = warnaUnik[i];
    const idx = i + 1;
    palette[idx * 3] = rgb & 255;
    palette[idx * 3 + 1] = (rgb >>> 8) & 255;
    palette[idx * 3 + 2] = (rgb >>> 16) & 255;
    exactMap.set(rgb, idx);
  }

  const cariIndeks = c => {
    if (((c >>> 24) & 255) < 128) return 0;
    const rgb = c & 0x00ffffff;
    const hit = exactMap.get(rgb);
    if (hit !== undefined) return hit;
    if (!warnaUnik.length) return 0;
    const r = rgb & 255, g = (rgb >>> 8) & 255, b = (rgb >>> 16) & 255;
    let best = 1, bestD = Infinity;
    for (let i = 0; i < warnaUnik.length; i++) {
      const u = warnaUnik[i];
      const dr = r - (u & 255), dg = g - ((u >>> 8) & 255), db = b - ((u >>> 16) & 255);
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) { bestD = d; best = i + 1; }
    }
    exactMap.set(rgb, best);
    return best;
  };

  return { palette, bitSize, cariIndeks };
}

/** Kompres indeks piksel GIF dengan algoritma LZW standar (variable-length 3..12 bit + sub-blocks). */
function encodeLzwGif(indeksPiksel, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;

  const bytesOut = [minCodeSize];
  let sub = [];
  let bitBuf = 0;
  let bitCnt = 0;

  const flushSub = () => {
    if (!sub.length) return;
    bytesOut.push(sub.length, ...sub);
    sub = [];
  };

  const emit = code => {
    bitBuf |= (code << bitCnt);
    bitCnt += codeSize;
    while (bitCnt >= 8) {
      sub.push(bitBuf & 255);
      if (sub.length === 255) flushSub();
      bitBuf >>>= 8;
      bitCnt -= 8;
    }
  };

  let dict = new Map();
  const resetDict = () => {
    dict = new Map();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  emit(clearCode);
  if (indeksPiksel.length > 0) {
    let prefix = indeksPiksel[0];
    for (let i = 1; i < indeksPiksel.length; i++) {
      const k = indeksPiksel[i];
      const key = (prefix << 8) | k;
      const hit = dict.get(key);
      if (hit !== undefined) {
        prefix = hit;
      } else {
        emit(prefix);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          /* Standar GIF89a LZW: decoder tertinggal 1 entri di belakang encoder saat menyisipkan
             kode ke kamus, sehingga decoder menaikkan codeSize setelah menerima simbol berikutnya
             (tepat ketika nextCode melampaui 1 << codeSize). */
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(clearCode);
          resetDict();
        }
        prefix = k;
      }
    }
    emit(prefix);
  }
  emit(eoiCode);

  if (bitCnt > 0) {
    sub.push(bitBuf & 255);
    if (sub.length === 255) flushSub();
  }
  flushSub();
  bytesOut.push(0); // block terminator
  return bytesOut;
}

/**
 * Encode seluruh frame (atau rentang Frame Tag) proyek menjadi biner Animated GIF89a (`Uint8Array`).
 */
export function encodeGifAnimasi(proyek, {
  skala = 4,
  latarHex = null,
  loop = 0,
  tagId = '',
} = {}) {
  const frameIdxs = rentangFrameUntukTag(proyek, tagId);
  const latarU32 = latarHex ? hexKeU32(latarHex) : 0;
  const framesScaled = frameIdxs.map(fi => {
    const komp = komposisiFrame(proyek, fi);
    const scaled = skalaBufferFrame(komp, proyek.lebar, proyek.tinggi, skala, latarU32);
    return { ...scaled, durasi: proyek.frame[fi]?.durasi || 120 };
  });

  const W = framesScaled[0].w;
  const H = framesScaled[0].h;
  const { palette, bitSize, cariIndeks } = bangunPaletGif(framesScaled.map(f => f.data));
  const minCodeSize = Math.max(2, bitSize);
  const adaTransparan = !latarHex;

  const out = [];
  const pushStr = s => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
  const pushU16 = v => { out.push(v & 255, (v >>> 8) & 255); };

  /* Header GIF89a */
  pushStr('GIF89a');
  /* Logical Screen Descriptor */
  pushU16(W);
  pushU16(H);
  out.push(0x80 | ((bitSize - 1) << 4) | (bitSize - 1)); // Global Color Table flag + size
  out.push(0); // background color index
  out.push(0); // pixel aspect ratio
  /* Global Color Table */
  for (let i = 0; i < palette.length; i++) out.push(palette[i]);

  /* NETSCAPE2.0 Application Extension (Looping Animasi) */
  if (framesScaled.length > 1) {
    out.push(0x21, 0xff, 11);
    pushStr('NETSCAPE2.0');
    out.push(3, 1);
    pushU16(Math.max(0, loop));
    out.push(0);
  }

  /* Setiap Frame: Graphic Control Extension + Image Descriptor + LZW Data */
  for (const fr of framesScaled) {
    const delayCs = Math.max(2, Math.round((fr.durasi || 120) / 10));
    out.push(0x21, 0xf9, 4);
    /* Disposal = 2 (restore to background) agar transparansi antar frame bersih! */
    out.push((2 << 2) | (adaTransparan ? 1 : 0));
    pushU16(delayCs);
    out.push(0); // transparent color index = 0
    out.push(0);

    /* Image Descriptor */
    out.push(0x2c);
    pushU16(0); pushU16(0);
    pushU16(W); pushU16(H);
    out.push(0); // no local color table

    const idxBuf = new Uint8Array(W * H);
    for (let i = 0; i < fr.data.length; i++) idxBuf[i] = cariIndeks(fr.data[i]);
    const lzw = encodeLzwGif(idxBuf, minCodeSize);
    for (let i = 0; i < lzw.length; i++) out.push(lzw[i]);
  }

  out.push(0x3b); // GIF Trailer
  return new Uint8Array(out);
}

/* ══════════════ P5.1b: SPRITE SHEET + JSON ATLAS (ASEPRITE / GODOT / PHASER / UNITY) ══════════════ */

/**
 * Bangun buffer piksel Sprite Sheet + objek JSON Metadata standar industri.
 * Tata letak: 'horizontal' | 'vertical' | 'grid'
 */
export function buatSpriteSheet(proyek, {
  tata = 'horizontal',
  skala = 1,
  padding = 0,
  latarHex = null,
  namaGambar = 'spritesheet.png',
} = {}) {
  const sc = Math.max(1, Math.min(16, Math.round(skala) || 1));
  const pad = Math.max(0, Math.min(16, Math.round(padding) || 0));
  const n = proyek.frame.length;
  const fw = proyek.lebar * sc;
  const fh = proyek.tinggi * sc;

  let cols = n, rows = 1;
  if (tata === 'vertical') { cols = 1; rows = n; }
  else if (tata === 'grid') { cols = Math.ceil(Math.sqrt(n)); rows = Math.ceil(n / cols); }

  const sheetW = cols * fw + Math.max(0, cols - 1) * pad;
  const sheetH = rows * fh + Math.max(0, rows - 1) * pad;
  const latarU32 = latarHex ? hexKeU32(latarHex) : 0;
  const sheet = new Uint32Array(sheetW * sheetH);
  if (latarU32) sheet.fill(latarU32);

  const slug = (proyek.nama || 'sprite').toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'sprite';
  const framesMeta = {};

  for (let i = 0; i < n; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ox = col * (fw + pad);
    const oy = row * (fh + pad);
    const komp = komposisiFrame(proyek, i);
    const scaled = skalaBufferFrame(komp, proyek.lebar, proyek.tinggi, sc, latarU32);

    for (let y = 0; y < fh; y++) {
      const dstRow = (oy + y) * sheetW + ox;
      const srcRow = y * fw;
      for (let x = 0; x < fw; x++) sheet[dstRow + x] = scaled.data[srcRow + x];
    }

    framesMeta[`${slug}_${i}.png`] = {
      frame: { x: ox, y: oy, w: fw, h: fh },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: fw, h: fh },
      sourceSize: { w: fw, h: fh },
      duration: proyek.frame[i]?.durasi || 120,
    };
  }

  const meta = {
    frames: framesMeta,
    meta: {
      app: 'Studio Piksel Hara',
      version: '1.0',
      image: namaGambar,
      format: 'RGBA8888',
      size: { w: sheetW, h: sheetH },
      scale: String(sc),
      frameTags: (proyek.tags || []).map(tg => ({
        name: tg.nama,
        from: tg.dari,
        to: tg.ke,
        direction: 'forward',
        color: tg.warna,
      })),
    },
  };

  return { data: sheet, w: sheetW, h: sheetH, cols, rows, json: meta };
}

/** Render objek Sprite Sheet ke elemen `<canvas>` untuk diubah menjadi PNG / Blob. */
export function spriteSheetKeKanvas(sheetObj) {
  const cv = document.createElement('canvas');
  cv.width = sheetObj.w;
  cv.height = sheetObj.h;
  const ctx = cv.getContext('2d');
  const id = ctx.createImageData(sheetObj.w, sheetObj.h);
  new Uint32Array(id.data.buffer).set(sheetObj.data);
  ctx.putImageData(id, 0, 0);
  return cv;
}

/* ══════════════ P5.1c: ENCODER ZIP MURNI (STORE + CRC-32 IEEE) ══════════════ */

const TABEL_CRC32 = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

export function hitungCrc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = TABEL_CRC32[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Bangun arsip `.zip` valid (metode Store, 0 dependensi) dari array `{ nama: string, data: Uint8Array }`.
 */
export function buatArsipZip(daftarBerkas) {
  const enc = new TextEncoder();
  const localParts = [];
  const cdParts = [];
  let offset = 0;

  const tulisU16 = (arr, pos, v) => { arr[pos] = v & 255; arr[pos + 1] = (v >>> 8) & 255; };
  const tulisU32 = (arr, pos, v) => {
    arr[pos] = v & 255;
    arr[pos + 1] = (v >>> 8) & 255;
    arr[pos + 2] = (v >>> 16) & 255;
    arr[pos + 3] = (v >>> 24) & 255;
  };

  for (const item of daftarBerkas) {
    const namaBytes = enc.encode(item.nama);
    const data = item.data instanceof Uint8Array ? item.data : enc.encode(String(item.data));
    const crc = hitungCrc32(data);

    /* Local File Header (30 + nama + data), flag 0x0800 = UTF-8 filename */
    const lh = new Uint8Array(30 + namaBytes.length);
    tulisU32(lh, 0, 0x04034b50);
    tulisU16(lh, 4, 20);     // version needed
    tulisU16(lh, 6, 0x0800); // UTF-8 filename flag
    tulisU16(lh, 8, 0);      // method = Store
    tulisU32(lh, 14, crc);
    tulisU32(lh, 18, data.length);
    tulisU32(lh, 22, data.length);
    tulisU16(lh, 26, namaBytes.length);
    lh.set(namaBytes, 30);

    localParts.push(lh, data);

    /* Central Directory Header (46 + nama) */
    const cd = new Uint8Array(46 + namaBytes.length);
    tulisU32(cd, 0, 0x02014b50);
    tulisU16(cd, 4, 20);
    tulisU16(cd, 6, 20);
    tulisU16(cd, 8, 0x0800); // UTF-8 filename flag
    tulisU16(cd, 10, 0);
    tulisU32(cd, 16, crc);
    tulisU32(cd, 20, data.length);
    tulisU32(cd, 24, data.length);
    tulisU16(cd, 28, namaBytes.length);
    tulisU32(cd, 42, offset);
    cd.set(namaBytes, 46);
    cdParts.push(cd);

    offset += lh.length + data.length;
  }

  let cdSize = 0;
  for (const p of cdParts) cdSize += p.length;

  /* End of Central Directory (22 byte) */
  const eocd = new Uint8Array(22);
  tulisU32(eocd, 0, 0x06054b50);
  tulisU16(eocd, 8, daftarBerkas.length);
  tulisU16(eocd, 10, daftarBerkas.length);
  tulisU32(eocd, 12, cdSize);
  tulisU32(eocd, 16, offset);

  const total = offset + cdSize + eocd.length;
  const zip = new Uint8Array(total);
  let ptr = 0;
  for (const p of localParts) { zip.set(p, ptr); ptr += p.length; }
  for (const p of cdParts) { zip.set(p, ptr); ptr += p.length; }
  zip.set(eocd, ptr);
  return zip;
}

/** Kemas seluruh frame proyek menjadi arsip `.zip` berisi PNG per-frame + `metadata.json`. */
export async function eksporZipPerFrame(proyek, { skala = 4, latarHex = null } = {}) {
  const berkas = [];
  const latarU32 = latarHex ? hexKeU32(latarHex) : 0;

  for (let i = 0; i < proyek.frame.length; i++) {
    const komp = komposisiFrame(proyek, i);
    const sc = skalaBufferFrame(komp, proyek.lebar, proyek.tinggi, skala, latarU32);
    const cv = spriteSheetKeKanvas(sc);
    const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const num = String(i + 1).padStart(3, '0');
    berkas.push({ nama: `frame-${num}.png`, data: bytes });
  }

  const info = {
    app: 'Studio Piksel Hara',
    nama: proyek.nama,
    lebar: proyek.lebar * Math.max(1, Math.round(skala)),
    tinggi: proyek.tinggi * Math.max(1, Math.round(skala)),
    frames: proyek.frame.map((f, i) => ({
      file: `frame-${String(i + 1).padStart(3, '0')}.png`,
      durasiMs: f.durasi || 120,
    })),
    tags: proyek.tags || [],
  };
  berkas.push({ nama: 'metadata.json', data: new TextEncoder().encode(JSON.stringify(info, null, 2)) });
  return buatArsipZip(berkas);
}

/* ══════════════ P5.1d: BERKAS PROYEK PORTABEL `.harapx` ══════════════ */

/** Serialisasi penuh proyek ke string JSON berkas `.harapx`. */
export function serialisasiHarapx(proyek) {
  const celsB64 = {};
  for (const [k, v] of Object.entries(proyek.cels || {})) {
    if (v instanceof Uint32Array) {
      celsB64[k] = u8KeBase64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    }
  }
  return JSON.stringify({
    format: 'harapx',
    versi: 1,
    nama: proyek.nama,
    lebar: proyek.lebar,
    tinggi: proyek.tinggi,
    paletId: proyek.paletId || 'endesga32',
    paletKustom: Array.isArray(proyek.paletKustom) ? proyek.paletKustom : [],
    layerAktif: proyek.layerAktif || 0,
    frameAktif: proyek.frameAktif || 0,
    layer: proyek.layer,
    frame: proyek.frame,
    tags: Array.isArray(proyek.tags) ? proyek.tags : [],
    celLinks: proyek.celLinks || {},
    pivot: proyek.pivot ? { ...proyek.pivot } : undefined,
    hitboxes: Array.isArray(proyek.hitboxes) ? proyek.hitboxes.map(h => ({ ...h })) : undefined,
    nineSlice: proyek.nineSlice ? { ...proyek.nineSlice } : undefined,
    cels: celsB64,
  });
}

/** Pulihkan string JSON berkas `.harapx` menjadi objek proyek Studio Piksel siap pakai. */
export function deserialisasiHarapx(teksJson) {
  const raw = typeof teksJson === 'string' ? JSON.parse(teksJson) : teksJson;
  if (!raw || raw.format !== 'harapx' || !raw.lebar || !raw.tinggi) {
    throw new Error('Berkas .harapx tidak valid');
  }
  const p = buatProyekBaru({
    nama: raw.nama || 'Proyek Impor',
    lebar: raw.lebar,
    tinggi: raw.tinggi,
    paletId: raw.paletId || 'endesga32',
    paletKustom: raw.paletKustom || [],
  });
  if (Array.isArray(raw.layer) && raw.layer.length) {
    p.layer = raw.layer.map((l, i) => normalisasiLayer(l, i));
  }
  if (Array.isArray(raw.frame) && raw.frame.length) {
    p.frame = raw.frame.map((f, i) => ({
      id: String(f?.id || `F${i + 1}`),
      durasi: Math.max(20, Math.min(5000, Math.round(Number(f?.durasi)) || 120)),
    }));
  }
  const maksF = p.frame.length - 1;
  p.tags = Array.isArray(raw.tags)
    ? raw.tags
        .filter(t => t && typeof t === 'object')
        .map((t, i) => {
          const a = Math.max(0, Math.min(maksF, Math.round(Number(t.dari)) || 0));
          const b = Math.max(a, Math.min(maksF, Math.round(Number(t.ke)) || a));
          return {
            id: String(t.id || `T${i + 1}`),
            nama: String(t.nama || 'tag').trim().slice(0, 24) || 'tag',
            dari: a,
            ke: b,
            warna: String(t.warna || '#38bdf8'),
          };
        })
    : [];
  p.layerAktif = Math.min(p.layer.length - 1, Math.max(0, Math.round(Number(raw.layerAktif)) || 0));
  p.frameAktif = Math.min(p.frame.length - 1, Math.max(0, Math.round(Number(raw.frameAktif)) || 0));
  if (raw.pivot && typeof raw.pivot === 'object') p.pivot = { ...raw.pivot };
  if (Array.isArray(raw.hitboxes)) p.hitboxes = raw.hitboxes.map(h => ({ ...h }));
  if (raw.nineSlice && typeof raw.nineSlice === 'object') p.nineSlice = { ...raw.nineSlice };

  const len = p.lebar * p.tinggi;
  p.cels = {};
  for (const [k, b64] of Object.entries(raw.cels || {})) {
    if (typeof b64 !== 'string') continue;
    const bytes = base64KeU8(b64);
    if (bytes.byteLength === len * 4) {
      p.cels[k] = new Uint32Array(bytes.buffer.slice(0));
    }
  }
  /* Bersihkan celLinks agar hanya mempertahankan tautan valid tanpa self-loop/yatim */
  p.celLinks = {};
  if (raw.celLinks && typeof raw.celLinks === 'object') {
    for (const [k, v] of Object.entries(raw.celLinks)) {
      if (typeof v === 'string' && v !== k && p.cels[v] instanceof Uint32Array) {
        p.celLinks[k] = v;
      }
    }
  }
  const k0 = kunciCel(p.layer[0].id, p.frame[0].id);
  if (!p.cels[k0] && !p.celLinks[k0]) p.cels[k0] = new Uint32Array(len);
  return p;
}
