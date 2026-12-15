/* Fase 7 Bagian 4 (F7.16 & F7.17) — Produksi Cetak & Privasi Profesional (100% Lokal, 0 MB):
   - F7.16: Soft Proofing CMYK (Coated FOGRA39 / Uncoated Matte / Newsprint) + Out-of-Gamut Warning (ΔE CIE Lab)
   - F7.17: Selective EXIF / IPTC Privacy Editor (Penulis Biner APP1 TIFF/EXIF JPEG murni:
            Hapus GPS saja sambil mempertahankan Kamera/Tanggal/ISO, + sematkan Artist/Copyright/Deskripsi!) */

import { rgbKeLab } from './film-darkroom.js?v=20261215135627';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* ═══════════════════════════════════════════════════════════════════════════
   F7.16 · SOFT PROOFING CMYK & OUT-OF-GAMUT WARNING
   ═══════════════════════════════════════════════════════════════════════════ */

export const PROFIL_CETAK_CMYK = Object.freeze([
  {
    id: 'tanpa',
    nama: 'sRGB',
    label: 'sRGB Standar',
    /* Nilai dummy saat off */
    kertas: [255, 255, 255], tintaHitam: [0, 0, 0],
    dotGain: 0, tac: 4.0, gcr: 0.7, ambangOog: 999,
    mat: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  },
  {
    id: 'coated-fogra39',
    nama: 'Coated (FOGRA39)',
    label: 'Coated (FOGRA39)',
    /* Kertas art paper glossy putih agak hangat, hitam tinta pekat ~16 */
    kertas: [248, 247, 243], tintaHitam: [16, 17, 19],
    dotGain: 0.14, tac: 3.1, gcr: 0.72, ambangOog: 10.5,
    /* Simulasi serapan tinta CMY nyata (Cyan tidak 100% bebas serap hijau, Magenta cenderung merah, dll.) */
    mat: [
      [0.86, 0.10, 0.04],
      [0.08, 0.84, 0.08],
      [0.05, 0.14, 0.81],
    ],
  },
  {
    id: 'uncoated-matte',
    nama: 'Uncoated Matte',
    label: 'Uncoated Matte',
    /* Kertas HVS/doff menyerap tinta lebih banyak -> gamut lebih sempit, hitam lebih terangkat */
    kertas: [244, 241, 234], tintaHitam: [32, 32, 34],
    dotGain: 0.22, tac: 2.75, gcr: 0.75, ambangOog: 8.5,
    mat: [
      [0.80, 0.13, 0.07],
      [0.11, 0.78, 0.11],
      [0.08, 0.18, 0.74],
    ],
  },
  {
    id: 'newsprint-snap',
    nama: 'Newsprint (SNAP)',
    label: 'Newsprint (SNAP)',
    /* Kertas koran keabuan hangat, dot gain tinggi, gamut sempit */
    kertas: [228, 223, 210], tintaHitam: [46, 45, 44],
    dotGain: 0.30, tac: 2.35, gcr: 0.80, ambangOog: 7.0,
    mat: [
      [0.72, 0.17, 0.11],
      [0.14, 0.72, 0.14],
      [0.12, 0.22, 0.66],
    ],
  },
]);

export function ambilProfilCmyk(id) {
  const kunci = typeof id === 'object' && id ? id.id : id;
  return PROFIL_CETAK_CMYK.find(p => p.id === kunci) || PROFIL_CETAK_CMYK[0];
}

export function rgbKeCmykProfil(r, g, b, profilId = 'coated-fogra39') {
  const prof = ambilProfilCmyk(profilId);
  const rn = jepit(r / 255, 0, 1);
  const gn = jepit(g / 255, 0, 1);
  const bn = jepit(b / 255, 0, 1);

  const kRaw = 1 - Math.max(rn, gn, bn);
  let c = 0, m = 0, y = 0, k = kRaw * prof.gcr;
  const denom = Math.max(1e-4, 1 - k);
  c = jepit((1 - rn - k) / denom, 0, 1);
  m = jepit((1 - gn - k) / denom, 0, 1);
  y = jepit((1 - bn - k) / denom, 0, 1);
  /* Batasi Total Ink Coverage (TAC) sesuai spesifikasi kertas cetak */
  const totalTinta = c + m + y + k;
  if (totalTinta > prof.tac) {
    const rasio = (prof.tac - k) / Math.max(1e-4, c + m + y);
    c = jepit(c * rasio, 0, 1);
    m = jepit(m * rasio, 0, 1);
    y = jepit(y * rasio, 0, 1);
  }
  return { c, m, y, k };
}

export function cmykKeRgbSimulasi(c, m, y, k, profilId = 'coated-fogra39') {
  if (typeof c === 'object' && c !== null) {
    profilId = m || 'coated-fogra39';
    k = c.k; y = c.y; m = c.m; c = c.c;
  }
  const prof = ambilProfilCmyk(profilId);
  if (prof.id === 'tanpa') {
    const r = Math.round(255 * (1 - c) * (1 - k));
    const g = Math.round(255 * (1 - m) * (1 - k));
    const b = Math.round(255 * (1 - y) * (1 - k));
    return [r, g, b];
  }
  /* Terapkan kurva dot gain realistis (tinta melebar di midtone kertas) */
  const dg = v => jepit(v + prof.dotGain * v * (1 - v), 0, 1);
  const cd = dg(c), md = dg(m), yd = dg(y), kd = dg(k);

  /* Tinta cetak memiliki serapan lintas-kanal (matriks tinta CMY tidak ideal seperti RGB monitor) */
  const serapR = jepit(prof.mat[0][0] * cd + prof.mat[0][1] * md + prof.mat[0][2] * yd, 0, 1);
  const serapG = jepit(prof.mat[1][0] * cd + prof.mat[1][1] * md + prof.mat[1][2] * yd, 0, 1);
  const serapB = jepit(prof.mat[2][0] * cd + prof.mat[2][1] * md + prof.mat[2][2] * yd, 0, 1);

  const tr = (1 - serapR) * (1 - kd);
  const tg = (1 - serapG) * (1 - kd);
  const tb = (1 - serapB) * (1 - kd);

  const [wr, wg, wb] = prof.kertas;
  const [br, bg, bb] = prof.tintaHitam;
  return [
    Math.round(jepit(br + (wr - br) * tr, 0, 255)),
    Math.round(jepit(bg + (wg - bg) * tg, 0, 255)),
    Math.round(jepit(bb + (wb - bb) * tb, 0, 255)),
  ];
}

export function deteksiOutOfGamutCmyk(r, g, b, profilId = 'coated-fogra39', ambangOverride) {
  const prof = ambilProfilCmyk(profilId);
  if (prof.id === 'tanpa') return { oog: false, outOfGamut: false, deltaE: 0, sim: [r, g, b] };
  const { c, m, y, k } = rgbKeCmykProfil(r, g, b, prof.id);
  const sim = cmykKeRgbSimulasi(c, m, y, k, prof.id);
  const [L1, a1, b1] = rgbKeLab(r, g, b);
  const [L2, a2, b2] = rgbKeLab(sim[0], sim[1], sim[2]);
  /* Fokuskan peringatan gamut pada penyimpangan kromatik (a,b) + bobot ringan luminansi */
  const dL = (L1 - L2) * 0.45;
  const da = a1 - a2;
  const db = b1 - b2;
  const deltaE = Math.sqrt(dL * dL + da * da + db * db);
  const ambang = Number.isFinite(ambangOverride) ? ambangOverride : prof.ambangOog;
  const oog = deltaE > ambang;
  return { oog, outOfGamut: oog, deltaE, sim };
}

export function terapkanSoftProofCmykData(data, w, h, opsi = {}) {
  const prof = ambilProfilCmyk(opsi.profil || 'tanpa');
  if (prof.id === 'tanpa' || !data || !w || !h) {
    return { profil: prof.id, persenOog: 0, persenOutOfGamut: 0, jumlahOog: 0, totalPiksel: w * h };
  }
  const tampilGamut = !!opsi.tampilGamut;
  const ambang = Number.isFinite(opsi.ambangDeltaE) ? opsi.ambangDeltaE : prof.ambangOog;
  const total = w * h;
  let jumlahOog = 0;

  for (let p = 0, i = 0; p < total; p++, i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const { oog, sim } = deteksiOutOfGamutCmyk(r, g, b, prof.id, ambang);
    if (oog) jumlahOog++;
    if (tampilGamut && oog) {
      /* Sorotan peringatan Out-of-Gamut cyan kontras tinggi yang mudah dikenali */
      data[i]     = Math.round(sim[0] * 0.25 + 0 * 0.75);
      data[i + 1] = Math.round(sim[1] * 0.25 + 235 * 0.75);
      data[i + 2] = Math.round(sim[2] * 0.25 + 255 * 0.75);
    } else {
      data[i]     = sim[0];
      data[i + 1] = sim[1];
      data[i + 2] = sim[2];
    }
  }
  const persenOog = Math.round((jumlahOog / Math.max(1, total)) * 1000) / 10;
  return {
    profil: prof.id,
    persenOog,
    persenOutOfGamut: persenOog,
    jumlahOog,
    totalPiksel: total,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.17 · SELECTIVE EXIF / IPTC PRIVACY EDITOR (Penulis Biner APP1 JPEG)
   ═══════════════════════════════════════════════════════════════════════════ */

const KUNCI_HAK_CIPTA = 'hara_foto_privasi_exif_v1';

export function muatPreferensiExif() {
  try {
    const raw = localStorage.getItem(KUNCI_HAK_CIPTA);
    const o = raw ? JSON.parse(raw) : {};
    return {
      mode: ['bersih-semua', 'hapus-gps-saja', 'hak-cipta'].includes(o.mode) ? o.mode : 'bersih-semua',
      artist: String(o.artist || '').slice(0, 80),
      copyright: String(o.copyright || '').slice(0, 120),
      deskripsi: String(o.deskripsi || '').slice(0, 160),
    };
  } catch {
    return { mode: 'bersih-semua', artist: '', copyright: '', deskripsi: '' };
  }
}

export function simpanPreferensiExif(pref) {
  try {
    localStorage.setItem(KUNCI_HAK_CIPTA, JSON.stringify({
      mode: ['bersih-semua', 'hapus-gps-saja', 'hak-cipta'].includes(pref?.mode) ? pref.mode : 'bersih-semua',
      artist: String(pref?.artist || '').slice(0, 80),
      copyright: String(pref?.copyright || '').slice(0, 120),
      deskripsi: String(pref?.deskripsi || '').slice(0, 160),
    }));
  } catch { /* abaikan bila storage penuh */ }
}

function tulisAsciiBytes(str) {
  const bersih = String(str || '').replace(/[^\x20-\x7e]/g, ' ').trim();
  const out = new Uint8Array(bersih.length + 1);
  for (let i = 0; i < bersih.length; i++) out[i] = bersih.charCodeAt(i);
  out[bersih.length] = 0;
  return out;
}

function parseRasionalExif(teks, jenis) {
  const s = String(teks || '').trim();
  if (!s) return null;
  if (jenis === 'aperture') {
    const m = s.match(/([\d.]+)/);
    if (!m) return null;
    const v = parseFloat(m[1]);
    return Number.isFinite(v) && v > 0 ? [Math.round(v * 10), 10] : null;
  }
  if (jenis === 'shutter') {
    const frac = s.match(/1\s*\/\s*(\d+)/);
    if (frac) return [1, Math.max(1, parseInt(frac[1], 10))];
    const m = s.match(/([\d.]+)/);
    if (!m) return null;
    const v = parseFloat(m[1]);
    return Number.isFinite(v) && v > 0 ? [Math.round(v * 10), 10] : null;
  }
  if (jenis === 'fokal') {
    const m = s.match(/([\d.]+)/);
    if (!m) return null;
    const v = parseFloat(m[1]);
    return Number.isFinite(v) && v > 0 ? [Math.round(v * 10), 10] : null;
  }
  return null;
}

function normalisasiMetaPrivasi(opsi = {}) {
  if (!opsi || typeof opsi !== 'object') return null;
  if (opsi.mode === 'bersih-semua') return null;
  const ex = opsi.exifAsli || {};
  const dariMode = typeof opsi.mode === 'string';
  const meta = {};
  if (!dariMode || opsi.mode === 'hapus-gps-saja' || opsi.mode === 'hak-cipta') {
    if (opsi.kamera || ex.kamera) meta.kamera = opsi.kamera || ex.kamera;
    if (opsi.tanggal || ex.tanggal) meta.tanggal = opsi.tanggal || ex.tanggal;
    if (opsi.iso || ex.iso) meta.iso = opsi.iso || ex.iso;
    if (opsi.aperture || ex.aperture) meta.aperture = opsi.aperture || ex.aperture;
    if (opsi.shutter || ex.shutter) meta.shutter = opsi.shutter || ex.shutter;
    if (opsi.fokal || ex.fokal) meta.fokal = opsi.fokal || ex.fokal;
  }
  if (!dariMode || opsi.mode === 'hak-cipta') {
    if (opsi.artist) meta.artist = opsi.artist;
    if (opsi.copyright) meta.copyright = opsi.copyright;
    if (opsi.deskripsi) meta.deskripsi = opsi.deskripsi;
  }
  return meta;
}

/* Bangun segmen biner APP1 (FF E1 len "Exif\0\0" + TIFF LE IFD0 + ExifIFD) TANPA tag GPS (0x8825)! */
export function bangunSegmenExifJpeg(opsi = {}) {
  const meta = normalisasiMetaPrivasi(opsi);
  if (!meta) return null;
  const ifd0Entri = [];
  const exifEntri = [];

  const pushAscii = (daftar, tag, teks) => {
    const b = tulisAsciiBytes(teks);
    if (b.length <= 1) return;
    daftar.push({ tag, tipe: 2, count: b.length, bytes: b });
  };
  const pushShort = (daftar, tag, val) => {
    const v = Math.round(Number(val) || 0);
    if (v <= 0) return;
    const b = new Uint8Array(2);
    new DataView(b.buffer).setUint16(0, v, true);
    daftar.push({ tag, tipe: 3, count: 1, bytes: b });
  };
  const pushRat = (daftar, tag, num, den) => {
    if (!den || num <= 0) return;
    const b = new Uint8Array(8);
    const dv = new DataView(b.buffer);
    dv.setUint32(0, num, true);
    dv.setUint32(4, den, true);
    daftar.push({ tag, tipe: 5, count: 1, bytes: b });
  };

  /* IFD0: kamera, software, tanggal, artist, copyright, deskripsi — SENGAJA TANPA GPS (0x8825)! */
  if (meta.deskripsi) pushAscii(ifd0Entri, 0x010E, meta.deskripsi);
  if (meta.kamera) pushAscii(ifd0Entri, 0x0110, meta.kamera);
  if (meta.tanggal) {
    const tglExif = String(meta.tanggal).replace(/^(\d{4})-(\d{2})-(\d{2})/, '$1:$2:$3');
    pushAscii(ifd0Entri, 0x0132, tglExif);
    pushAscii(exifEntri, 0x9003, tglExif);
  }
  if (meta.artist) pushAscii(ifd0Entri, 0x013B, meta.artist);
  if (meta.copyright) pushAscii(ifd0Entri, 0x8298, meta.copyright);

  /* ExifIFD: Shutter, Aperture, ISO, Fokal */
  const sh = parseRasionalExif(meta.shutter, 'shutter');
  if (sh) pushRat(exifEntri, 0x829A, sh[0], sh[1]);
  const ap = parseRasionalExif(meta.aperture, 'aperture');
  if (ap) pushRat(exifEntri, 0x829D, ap[0], ap[1]);
  const isoM = String(meta.iso || '').match(/(\d+)/);
  if (isoM) pushShort(exifEntri, 0x8827, parseInt(isoM[1], 10));
  const fk = parseRasionalExif(meta.fokal, 'fokal');
  if (fk) pushRat(exifEntri, 0x920A, fk[0], fk[1]);

  if (!ifd0Entri.length && !exifEntri.length) return null;
  pushAscii(ifd0Entri, 0x0131, 'Hara Studio Foto');

  /* Tambah placeholder pointer ExifIFD (0x8769) di IFD0 jika ExifIFD tidak kosong */
  let entriPtrExif = null;
  if (exifEntri.length) {
    entriPtrExif = { tag: 0x8769, tipe: 4, count: 1, bytes: new Uint8Array(4) };
    ifd0Entri.push(entriPtrExif);
  }

  /* Urutkan tag menaik sesuai spesifikasi TIFF 6.0 */
  ifd0Entri.sort((a, b) => a.tag - b.tag);
  exifEntri.sort((a, b) => a.tag - b.tag);

  /* Hitung tata letak offset dalam ruang TIFF */
  const ifd0Off = 8;
  const ifd0Size = 2 + ifd0Entri.length * 12 + 4;
  let cursor = ifd0Off + ifd0Size;

  for (const e of ifd0Entri) {
    if (e.bytes.length > 4) {
      e.valOff = cursor;
      cursor += e.bytes.length + (e.bytes.length & 1);
    }
  }

  const exifOff = exifEntri.length ? cursor : 0;
  if (entriPtrExif) new DataView(entriPtrExif.bytes.buffer).setUint32(0, exifOff, true);
  if (exifEntri.length) {
    const exifSize = 2 + exifEntri.length * 12 + 4;
    cursor += exifSize;
    for (const e of exifEntri) {
      if (e.bytes.length > 4) {
        e.valOff = cursor;
        cursor += e.bytes.length + (e.bytes.length & 1);
      }
    }
  }

  const tiffLen = cursor;
  /* Segmen APP1 = [0xFF, 0xE1, segLenHi, segLenLo, 'E','x','i','f',0,0, ...TIFF] */
  const segPayloadLen = 2 + 6 + tiffLen;
  if (segPayloadLen > 65530) return null;

  const seg = new Uint8Array(2 + segPayloadLen);
  const dv = new DataView(seg.buffer);
  seg[0] = 0xFF; seg[1] = 0xE1;
  dv.setUint16(2, segPayloadLen, false);
  seg[4] = 0x45; seg[5] = 0x78; seg[6] = 0x69; seg[7] = 0x66; seg[8] = 0x00; seg[9] = 0x00;

  const tBase = 10;
  /* Header TIFF Little-Endian */
  seg[tBase] = 0x49; seg[tBase + 1] = 0x49;
  dv.setUint16(tBase + 2, 42, true);
  dv.setUint32(tBase + 4, ifd0Off, true);

  const tulisIfd = (daftar, off) => {
    const base = tBase + off;
    dv.setUint16(base, daftar.length, true);
    for (let i = 0; i < daftar.length; i++) {
      const e = daftar[i];
      const pos = base + 2 + i * 12;
      dv.setUint16(pos, e.tag, true);
      dv.setUint16(pos + 2, e.tipe, true);
      dv.setUint32(pos + 4, e.count, true);
      if (e.bytes.length <= 4) {
        seg.set(e.bytes, pos + 8);
      } else {
        dv.setUint32(pos + 8, e.valOff, true);
        seg.set(e.bytes, tBase + e.valOff);
      }
    }
    dv.setUint32(base + 2 + daftar.length * 12, 0, true); /* next IFD = 0 */
  };

  tulisIfd(ifd0Entri, ifd0Off);
  if (exifEntri.length) tulisIfd(exifEntri, exifOff);
  return seg;
}

/* Sisipkan segmen APP1 EXIF bersih ke buffer JPEG (dan buang semua segmen APP1 Exif lama yang mungkin memuat GPS!) */
export function sisipkanExifKeJpegBuffer(jpegBuffer, meta = {}) {
  const u8 = new Uint8Array(jpegBuffer);
  if (u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) return u8;

  /* Kumpulkan bagian JPEG tanpa APP1 Exif lama */
  const potongan = [u8.subarray(0, 2)];
  const segBaru = bangunSegmenExifJpeg(meta);
  if (segBaru) potongan.push(segBaru);

  let pos = 2;
  while (pos + 4 <= u8.length && u8[pos] === 0xFF) {
    const marker = u8[pos + 1];
    if (marker === 0xDA || marker === 0xD9) {
      potongan.push(u8.subarray(pos));
      pos = u8.length;
      break;
    }
    const segLen = (u8[pos + 2] << 8) | u8[pos + 3];
    const akhir = Math.min(u8.length, pos + 2 + segLen);
    const adalahExifLama = marker === 0xE1 && segLen >= 8
      && u8[pos + 4] === 0x45 && u8[pos + 5] === 0x78 && u8[pos + 6] === 0x69 && u8[pos + 7] === 0x66;
    if (!adalahExifLama) potongan.push(u8.subarray(pos, akhir));
    pos = akhir;
  }
  if (pos < u8.length) potongan.push(u8.subarray(pos));

  const total = potongan.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of potongan) { out.set(p, off); off += p.length; }
  return out;
}

export async function terapkanPrivasiExifJpegBlob(blob, opsi = {}) {
  const { mode = 'bersih-semua' } = opsi || {};
  if (!blob || blob.type !== 'image/jpeg' || mode === 'bersih-semua') return blob;
  const meta = normalisasiMetaPrivasi(opsi);
  if (!meta || !Object.keys(meta).length) return blob;
  try {
    const ab = await blob.arrayBuffer();
    const out = sisipkanExifKeJpegBuffer(ab, meta);
    return new Blob([out], { type: 'image/jpeg' });
  } catch {
    return blob;
  }
}
