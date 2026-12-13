/* F7.5 · Dukungan Format Kamera Pro (RAW / DNG / CR2 / NEF / ARW & HEIC / HEIF — 100% Lokal):
   1. deteksiFormatPro(buffer, nama): identifikasi magic bytes TIFF/DNG/RAW & ISO BMFF HEIC/HEIF.
   2. ekstrakJpegDariTiffRaw(buffer): parser TIFF IFD + SubIFD biner murni untuk mengekstrak embedded
      JPEG resolusi penuh dari berkas kamera `.dng`, `.cr2`, `.nef`, `.arw`, `.orf`, `.rw2`.
   3. demosaicBayerRggb(raw, w, h, bitDepth): demosaicing Bilinear RGGB + Gray-World Auto White Balance
      + kurva Gamma sRGB untuk data sensor mentah DNG/CFA uncompressed!
   4. muatGambarFormatPro(blob, nama): pembungkus transparan yang mengembalikan `{ blob, format, pesan }`
      siap dibuka langsung oleh Studio Foto. */

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

export const EKSTENSI_PRO_ACCEPT = 'image/*,.dng,.cr2,.nef,.arw,.orf,.rw2,.raw,.heic,.heif';

export function deteksiFormatPro(buffer, namaBerkas = '') {
  const ext = String(namaBerkas || '').toLowerCase().split('.').pop() || '';
  if (buffer && buffer.byteLength >= 12) {
    const u = new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength));
    /* TIFF Little-Endian (II*\0) atau Big-Endian (MM\0*) -> DNG, CR2, NEF, ARW, TIFF */
    const isTiffLE = u[0] === 0x49 && u[1] === 0x49 && (u[2] === 0x2a || u[2] === 0x2b) && u[3] === 0x00;
    const isTiffBE = u[0] === 0x4d && u[1] === 0x4d && u[2] === 0x00 && (u[3] === 0x2a || u[3] === 0x2b);
    if (isTiffLE || isTiffBE) {
      if (['dng', 'cr2', 'nef', 'arw', 'orf', 'rw2', 'pef', 'srw', 'raw', 'tif', 'tiff'].includes(ext)) return 'dng-raw';
      return 'dng-raw';
    }
    /* ISO BMFF ftyp box -> HEIC / HEIF */
    if (u[4] === 0x66 && u[5] === 0x74 && u[6] === 0x79 && u[7] === 0x70) {
      const brand = String.fromCharCode(u[8], u[9], u[10], u[11]).toLowerCase();
      if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heim', 'heis'].includes(brand)) return 'heic';
    }
  }
  if (['dng', 'cr2', 'nef', 'arw', 'orf', 'rw2', 'raw'].includes(ext)) return 'dng-raw';
  if (['heic', 'heif'].includes(ext)) return 'heic';
  return 'standar';
}

/* ── Parser TIFF IFD + SubIFD untuk Ekstraksi Embedded Full-Res JPEG Preview ── */
export function ekstrakJpegDariTiffRaw(buffer) {
  if (!buffer || buffer.byteLength < 16) return null;
  const view = new DataView(buffer);
  const u8 = new Uint8Array(buffer);
  const le = u8[0] === 0x49 && u8[1] === 0x49;
  const be = u8[0] === 0x4d && u8[1] === 0x4d;
  if (!le && !be) return null;

  const r16 = off => (off + 2 <= buffer.byteLength ? view.getUint16(off, le) : 0);
  const r32 = off => (off + 4 <= buffer.byteLength ? view.getUint32(off, le) : 0);
  const kandidat = []; /* { offset, length } */
  const sudah = new Set();

  function bacaIfd(ifdOff, kedalaman = 0) {
    if (!ifdOff || ifdOff + 2 > buffer.byteLength || sudah.has(ifdOff) || kedalaman > 4) return;
    sudah.add(ifdOff);
    const nEntri = r16(ifdOff);
    if (!nEntri || nEntri > 512) return;

    let jpegOff = 0, jpegLen = 0;
    let stripOff = 0, stripLen = 0, kompresi = 0;
    const subIfds = [];

    for (let i = 0; i < nEntri; i++) {
      const eOff = ifdOff + 2 + i * 12;
      if (eOff + 12 > buffer.byteLength) break;
      const tag = r16(eOff);
      const tipe = r16(eOff + 2);
      const count = r32(eOff + 4);
      const valOff = eOff + 8;
      const val32 = (tipe === 3 && count === 1) ? r16(valOff) : r32(valOff);

      if (tag === 0x0103) kompresi = val32;             /* Compression: 6/7 = JPEG */
      else if (tag === 0x0201) jpegOff = val32;         /* JPEGInterchangeFormat */
      else if (tag === 0x0202) jpegLen = val32;         /* JPEGInterchangeFormatLength */
      else if (tag === 0x0111 && count === 1) stripOff = val32; /* StripOffsets */
      else if (tag === 0x0117 && count === 1) stripLen = val32; /* StripByteCounts */
      else if (tag === 0x014a) {                        /* SubIFDs */
        if (count === 1) subIfds.push(val32);
        else {
          const ptr = r32(valOff);
          for (let k = 0; k < Math.min(count, 8); k++) subIfds.push(r32(ptr + k * 4));
        }
      }
    }

    const cobaTambah = (off, len) => {
      if (off > 0 && len > 64 && off + len <= buffer.byteLength && u8[off] === 0xff && u8[off + 1] === 0xd8) {
        kandidat.push({ offset: off, length: len });
      }
    };
    cobaTambah(jpegOff, jpegLen);
    if (kompresi === 6 || kompresi === 7) cobaTambah(stripOff, stripLen);

    for (const sOff of subIfds) bacaIfd(sOff, kedalaman + 1);
    const nextIfd = r32(ifdOff + 2 + nEntri * 12);
    if (nextIfd) bacaIfd(nextIfd, kedalaman + 1);
  }

  bacaIfd(r32(4), 0);
  if (!kandidat.length) return null;

  /* Pilih embedded JPEG beresolusi/ukuran terbesar (bukan thumbnail kecil 160×120!) */
  kandidat.sort((a, b) => b.length - a.length);
  const terbaik = kandidat[0];
  return new Uint8Array(buffer, terbaik.offset, terbaik.length).slice();
}

/* ── Demosaicing Sensor Mentah Bayer RGGB + Auto White Balance + Gamma sRGB ── */
export function demosaicBayerRggb(raw, w, h, maxVal = 255) {
  const out = new Uint8ClampedArray(w * h * 4);
  if (!raw || raw.length < w * h || w < 2 || h < 2) return out;
  const skala = 1 / Math.max(1, maxVal);
  const at = (x, y) => raw[jepit(y, 0, h - 1) * w + jepit(x, 0, w - 1)] * skala;

  const linR = new Float32Array(w * h);
  const linG = new Float32Array(w * h);
  const linB = new Float32Array(w * h);
  let sumR = 0, sumG = 0, sumB = 0;

  for (let y = 0; y < h; y++) {
    const ganjilY = (y & 1) === 1;
    for (let x = 0; x < w; x++) {
      const ganjilX = (x & 1) === 1;
      const p = y * w + x;
      let r, g, b;
      if (!ganjilY && !ganjilX) {
        /* Piksel R */
        r = at(x, y);
        g = 0.25 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1));
        b = 0.25 * (at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1));
      } else if (!ganjilY && ganjilX) {
        /* Piksel G (baris R) */
        r = 0.5 * (at(x - 1, y) + at(x + 1, y));
        g = at(x, y);
        b = 0.5 * (at(x, y - 1) + at(x, y + 1));
      } else if (ganjilY && !ganjilX) {
        /* Piksel G (baris B) */
        r = 0.5 * (at(x, y - 1) + at(x, y + 1));
        g = at(x, y);
        b = 0.5 * (at(x - 1, y) + at(x + 1, y));
      } else {
        /* Piksel B */
        r = 0.25 * (at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1));
        g = 0.25 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1));
        b = at(x, y);
      }
      linR[p] = r; linG[p] = g; linB[p] = b;
      sumR += r; sumG += g; sumB += b;
    }
  }

  /* Gray-World Auto White Balance lembut (dibatasi agar tidak merusak warna dominan) */
  const n = w * h;
  const meanG = Math.max(1e-4, sumG / n);
  const gainR = jepit(meanG / Math.max(1e-4, sumR / n), 0.7, 1.8);
  const gainB = jepit(meanG / Math.max(1e-4, sumB / n), 0.7, 1.8);

  const linKeSrgb = v => {
    const c = jepit(v, 0, 1);
    return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
  };

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    out[i]     = linKeSrgb(linR[p] * gainR);
    out[i + 1] = linKeSrgb(linG[p]);
    out[i + 2] = linKeSrgb(linB[p] * gainB);
    out[i + 3] = 255;
  }
  return out;
}

/* ── Coba Decode Uncompressed TIFF/DNG 8/16-bit jika tidak ada Embedded JPEG ── */
function cobaDecodeUncompressedTiff(buffer) {
  const view = new DataView(buffer);
  const u8 = new Uint8Array(buffer);
  const le = u8[0] === 0x49 && u8[1] === 0x49;
  const r16 = off => (off + 2 <= buffer.byteLength ? view.getUint16(off, le) : 0);
  const r32 = off => (off + 4 <= buffer.byteLength ? view.getUint32(off, le) : 0);
  const ifdOff = r32(4);
  if (!ifdOff || ifdOff + 2 > buffer.byteLength) return null;
  const nEntri = r16(ifdOff);

  let w = 0, h = 0, bps = 8, spp = 1, komp = 1, photo = 2, stripOff = 0;
  for (let i = 0; i < nEntri; i++) {
    const eOff = ifdOff + 2 + i * 12;
    if (eOff + 12 > buffer.byteLength) break;
    const tag = r16(eOff), tipe = r16(eOff + 2), count = r32(eOff + 4);
    const val = (tipe === 3 && count === 1) ? r16(eOff + 8) : r32(eOff + 8);
    if (tag === 0x0100) w = val;
    else if (tag === 0x0101) h = val;
    else if (tag === 0x0102) bps = count === 1 ? val : r16(r32(eOff + 8));
    else if (tag === 0x0103) komp = val;
    else if (tag === 0x0106) photo = val;
    else if (tag === 0x0111) stripOff = count === 1 ? val : r32(r32(eOff + 8));
    else if (tag === 0x0115) spp = val;
  }
  if (komp !== 1 || !w || !h || w > 6000 || h > 6000 || !stripOff) return null;

  /* CFA Bayer 1-channel (Photometric 32803) */
  if (spp === 1 && (photo === 32803 || photo === 1)) {
    const n = w * h;
    if (bps === 16 && stripOff + n * 2 <= buffer.byteLength) {
      const raw = new Uint16Array(n);
      for (let i = 0; i < n; i++) raw[i] = r16(stripOff + i * 2);
      return { w, h, rgba: demosaicBayerRggb(raw, w, h, 65535) };
    }
    if (bps === 8 && stripOff + n <= buffer.byteLength) {
      return { w, h, rgba: demosaicBayerRggb(u8.subarray(stripOff, stripOff + n), w, h, 255) };
    }
  }
  /* RGB Uncompressed 3-channel 8-bit */
  if (spp === 3 && bps === 8 && stripOff + w * h * 3 <= buffer.byteLength) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let p = 0; p < w * h; p++) {
      out[p * 4] = u8[stripOff + p * 3];
      out[p * 4 + 1] = u8[stripOff + p * 3 + 1];
      out[p * 4 + 2] = u8[stripOff + p * 3 + 2];
      out[p * 4 + 3] = 255;
    }
    return { w, h, rgba: out };
  }
  return null;
}

/* ── API Utama untuk Membuka Berkas Format Kamera Pro di Studio Foto ── */
export async function muatGambarFormatPro(blob, namaBerkas = '') {
  if (!blob) return { blob, format: 'standar', pesan: '' };
  const ab = await blob.arrayBuffer();
  const format = deteksiFormatPro(ab, namaBerkas);
  if (format === 'standar') return { blob, format, pesan: '' };

  if (format === 'dng-raw') {
    const jpegBytes = ekstrakJpegDariTiffRaw(ab);
    if (jpegBytes) {
      return {
        blob: new Blob([jpegBytes], { type: 'image/jpeg' }),
        format: 'dng-raw',
        pesan: 'RAW / DNG dibuka (Pratinjau resolusi penuh)',
      };
    }
    const rawDecoded = cobaDecodeUncompressedTiff(ab);
    if (rawDecoded && typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = rawDecoded.w; c.height = rawDecoded.h;
      const ctx = c.getContext('2d');
      const id = ctx.createImageData(rawDecoded.w, rawDecoded.h);
      id.data.set(rawDecoded.rgba);
      ctx.putImageData(id, 0, 0);
      const pngBlob = await new Promise(res => c.toBlob(res, 'image/png'));
      if (pngBlob) {
        return { blob: pngBlob, format: 'dng-raw', pesan: 'RAW / DNG sensor Bayer berhasil di-demosaic' };
      }
    }
    return { blob, format: 'dng-raw', pesan: 'Format RAW ini tidak memuat pratinjau JPEG/Bayer standar' };
  }

  /* Format HEIC / HEIF: coba decode native browser (Safari / Android modern) */
  if (format === 'heic' && typeof createImageBitmap === 'function' && typeof document !== 'undefined') {
    try {
      const bmp = await createImageBitmap(blob);
      const c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      c.getContext('2d').drawImage(bmp, 0, 0);
      bmp.close?.();
      const jpgBlob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.95));
      if (jpgBlob) return { blob: jpgBlob, format: 'heic', pesan: 'HEIC berhasil dikonversi secara lokal' };
    } catch { /* fallback ke jalur browser <img> */ }
  }
  return { blob, format, pesan: '' };
}
