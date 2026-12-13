/* Parser EXIF JPEG murni JavaScript (100% offline, tanpa dependensi eksternal).
   Membaca header APP1 (Exif\0\0) -> TIFF IFD0 + ExifIFD + GPS Pointer dari ArrayBuffer
   untuk menampilkan info kamera/lensa/tanggal/ISO serta mendeteksi keberadaan tag GPS. */

function bacaAscii(view, offset, panjang) {
  let out = '';
  const batas = Math.min(view.byteLength, offset + panjang);
  for (let i = offset; i < batas; i++) {
    const ch = view.getUint8(i);
    if (ch === 0) break;
    if (ch >= 32 && ch <= 126) out += String.fromCharCode(ch);
  }
  return out.trim();
}

function bacaRasional(view, offset, le) {
  if (offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, le);
  const den = view.getUint32(offset + 4, le);
  if (!den) return null;
  return { num, den, nilai: num / den };
}

function bacaIfd(view, tiffStart, ifdOffset, le) {
  const peta = new Map();
  const base = tiffStart + ifdOffset;
  if (base < 0 || base + 2 > view.byteLength) return peta;
  const jumlah = view.getUint16(base, le);
  const ukuranTipe = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

  for (let i = 0; i < jumlah; i++) {
    const ent = base + 2 + i * 12;
    if (ent + 12 > view.byteLength) break;
    const tag = view.getUint16(ent, le);
    const tipe = view.getUint16(ent + 2, le);
    const count = view.getUint32(ent + 4, le);
    const byteLen = (ukuranTipe[tipe] || 1) * count;
    const valOff = byteLen <= 4 ? ent + 8 : tiffStart + view.getUint32(ent + 8, le);
    if (valOff < 0 || valOff >= view.byteLength) continue;

    if (tipe === 2) {
      peta.set(tag, bacaAscii(view, valOff, count));
    } else if (tipe === 3 && valOff + 2 <= view.byteLength) {
      peta.set(tag, view.getUint16(valOff, le));
    } else if (tipe === 4 && valOff + 4 <= view.byteLength) {
      peta.set(tag, view.getUint32(valOff, le));
    } else if (tipe === 5) {
      peta.set(tag, bacaRasional(view, valOff, le));
    }
  }
  return peta;
}

function formatShutter(ras) {
  if (!ras || !ras.nilai || ras.nilai <= 0) return '';
  if (ras.nilai >= 1) return `${Math.round(ras.nilai * 10) / 10}s`;
  const penyebut = Math.round(1 / ras.nilai);
  return penyebut > 0 ? `1/${penyebut}s` : '';
}

function formatTanggalStempel(str) {
  /* EXIF DateTime format: "YYYY:MM:DD HH:MM:SS" -> "'YY MM DD" */
  const m = String(str || '').match(/^(\d{4})[:-](\d{2})[:-](\d{2})/);
  if (!m) return '';
  return `'${m[1].slice(2)} ${m[2]} ${m[3]}`;
}

export function bacaExifDariBuffer(buffer) {
  const kosong = {
    adaExif: false,
    kamera: '',
    tanggal: '',
    tanggalStempel: '',
    iso: '',
    aperture: '',
    shutter: '',
    fokal: '',
    adaGps: false,
    artist: '',
    copyright: '',
    deskripsi: '',
  };
  if (!buffer || buffer.byteLength < 12) return kosong;
  const view = new DataView(buffer);
  /* Pastikan SOI JPEG (0xFFD8) */
  if (view.getUint16(0, false) !== 0xFFD8) return kosong;

  let pos = 2;
  while (pos + 4 < view.byteLength) {
    if (view.getUint8(pos) !== 0xFF) break;
    const marker = view.getUint8(pos + 1);
    if (marker === 0xDA || marker === 0xD9) break; /* SOS / EOI */
    const segLen = view.getUint16(pos + 2, false);
    if (segLen < 2) break;

    if (marker === 0xE1 && pos + 10 < view.byteLength) {
      const header = bacaAscii(view, pos + 4, 6);
      if (header === 'Exif') {
        const tiffStart = pos + 10;
        if (tiffStart + 8 > view.byteLength) break;
        const byteOrder = view.getUint16(tiffStart, false);
        const le = byteOrder === 0x4949;
        if (!le && byteOrder !== 0x4D4D) break;
        const ifd0Off = view.getUint32(tiffStart + 4, le);
        const ifd0 = bacaIfd(view, tiffStart, ifd0Off, le);

        const make = String(ifd0.get(0x010F) || '').trim();
        const model = String(ifd0.get(0x0110) || '').trim();
        let kamera = model;
        if (make && model && !model.toLowerCase().startsWith(make.toLowerCase())) {
          kamera = `${make} ${model}`;
        } else if (!model) {
          kamera = make;
        }

        const exifPtr = ifd0.get(0x8769);
        const exifIfd = typeof exifPtr === 'number' ? bacaIfd(view, tiffStart, exifPtr, le) : new Map();
        const gpsPtr = ifd0.get(0x8825);
        const adaGps = typeof gpsPtr === 'number' && gpsPtr > 0;

        const tglAsli = String(exifIfd.get(0x9003) || exifIfd.get(0x9004) || ifd0.get(0x0132) || '').trim();
        const isoVal = exifIfd.get(0x8827);
        const fNum = exifIfd.get(0x829D);
        const expTime = exifIfd.get(0x829A);
        const focal = exifIfd.get(0x920A);
        const artist = String(ifd0.get(0x013B) || '').trim();
        const copyright = String(ifd0.get(0x8298) || '').trim();
        const deskripsi = String(ifd0.get(0x010E) || '').trim();

        const tanggalBersih = tglAsli
          ? tglAsli.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')
          : '';

        return {
          adaExif: !!(kamera || tanggalBersih || isoVal || fNum || expTime || focal || adaGps || artist || copyright || deskripsi),
          kamera,
          tanggal: tanggalBersih,
          tanggalStempel: formatTanggalStempel(tglAsli),
          iso: isoVal ? `ISO ${isoVal}` : '',
          aperture: fNum && fNum.nilai ? `f/${Math.round(fNum.nilai * 10) / 10}` : '',
          shutter: formatShutter(expTime),
          fokal: focal && focal.nilai ? `${Math.round(focal.nilai)}mm` : '',
          adaGps,
          artist,
          copyright,
          deskripsi,
        };
      }
    }
    pos += 2 + segLen;
  }
  return kosong;
}

export async function bacaExifDariBlob(blob) {
  if (!blob) return bacaExifDariBuffer(null);
  try {
    const potong = blob.slice ? blob.slice(0, 131072) : blob;
    if (typeof potong.arrayBuffer === 'function') {
      const buf = await potong.arrayBuffer();
      return bacaExifDariBuffer(buf);
    }
    /* Fallback FileReader bila JSDOM/WebView lama belum punya Blob.arrayBuffer */
    if (typeof FileReader !== 'undefined') {
      const buf = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.onerror = () => rej(fr.error);
        fr.readAsArrayBuffer(potong);
      });
      return bacaExifDariBuffer(buf);
    }
  } catch {}
  return bacaExifDariBuffer(null);
}
