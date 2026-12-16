/* ══ Penulis PDF 1.4 Murni untuk Document Scanner (Searchable PDF, A4/F4/Letter, KTP 2-in-1) ══
   - 0 dependensi eksternal, menghasilkan %PDF-1.4 valid + tabel xref akurat
   - Ukuran kertas: 'asli' | 'a4' | 'f4' (215×330 mm khas Indonesia) | 'letter'
   - Orientasi: 'auto' | 'potret' | 'lanskap'
   - Margin, nomor halaman opsional, metadata (/Title, /Creator, /Author)
   - Mode Searchable PDF: menyisipkan lapis teks OCR tak terlihat (PDF operator `3 Tr`)
     tepat di posisi koordinat kata (`itemDariHasil`) menggunakan font standar /Helvetica (WinAnsi)
     sehingga teks dapat dicari (Ctrl+F) dan disalin di semua pembaca PDF. */

import { teksPdfUtf16 } from '../notes/pdf/ekspor-pdf.js?v=20261216011832';

const enc = new TextEncoder();

export const UKURAN_KERTAS_PT = {
  a4:     { w: 595.28, h: 841.89, label: 'A4 (210×297 mm)' },
  f4:     { w: 609.45, h: 935.43, label: 'F4 (215×330 mm)' },
  letter: { w: 612.0,  h: 792.0,  label: 'Letter (8.5×11 in)' },
  asli:   { w: 0,      h: 0,      label: 'Sesuai Asli' },
};

export const TARGET_UKURAN_BYTE = {
  asli:   0,
  '200kb': 200 * 1024,
  '500kb': 500 * 1024,
  '1mb':   1024 * 1024,
  '2mb':   2 * 1024 * 1024,
};

function angka(v) {
  return Number(v).toFixed(2).replace(/\.?0+$/, '') || '0';
}

/* Escape teks PDF literal WinAnsi (ASCII aman untuk font Type1 /Helvetica) */
export function sanitasiTeksWinAnsi(str) {
  const bersih = String(str || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ');
  return bersih.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/* Hitung dimensi halaman PDF & penempatan gambar dengan margin */
export function hitungTataLetakHalaman(pxW, pxH, opsi = {}) {
  const kertas = opsi.kertas || 'a4';
  const margin = Math.max(0, Number(opsi.marginPt) || 0);
  const orientasi = opsi.orientasi || 'auto';
  const rasio = pxW / Math.max(1, pxH);

  let pw, ph;
  if (kertas === 'asli' || !UKURAN_KERTAS_PT[kertas]) {
    const maks = 842;
    if (pxW >= pxH) { pw = maks; ph = maks / Math.max(0.1, rasio); }
    else { ph = maks; pw = maks * Math.min(10, rasio); }
  } else {
    const base = UKURAN_KERTAS_PT[kertas];
    const pakaiLanskap = orientasi === 'lanskap' || (orientasi === 'auto' && rasio > 1.15);
    pw = pakaiLanskap ? Math.max(base.w, base.h) : Math.min(base.w, base.h);
    ph = pakaiLanskap ? Math.min(base.w, base.h) : Math.max(base.w, base.h);
  }

  const areaW = Math.max(16, pw - margin * 2);
  const areaH = Math.max(16, ph - margin * 2 - (opsi.nomorHalaman ? 18 : 0));
  const areaRasio = areaW / areaH;
  let dw, dh;
  if (rasio > areaRasio) {
    dw = areaW;
    dh = areaW / rasio;
  } else {
    dh = areaH;
    dw = areaH * rasio;
  }
  const dx = margin + (areaW - dw) / 2;
  const dy = (opsi.nomorHalaman ? 18 : 0) + margin + (areaH - dh) / 2;
  return { pw, ph, dx, dy, dw, dh };
}

/* Bangun operator PDF teks tak terlihat (3 Tr) untuk satu halaman */
function bangunLapisTeksOcr(ocrItems, dx, dy, dw, dh) {
  if (!Array.isArray(ocrItems) || !ocrItems.length) return '';
  const baris = ['BT', '3 Tr'];
  let ada = false;
  for (const it of ocrItems) {
    const teks = sanitasiTeksWinAnsi(it?.str || '').trim();
    const box = it?.box;
    if (!teks || !box) continue;
    const fontPt = Math.max(5, Math.min(72, box.h * dh * 0.92));
    const tx = dx + box.x * dw;
    /* Koordinat PDF y=0 di bawah, bbox y=0 di atas */
    const ty = dy + dh - (box.y + box.h) * dh + fontPt * 0.15;
    const targetW = Math.max(4, box.w * dw);
    const estW = Math.max(1, teks.length * fontPt * 0.52);
    const tz = Math.max(40, Math.min(240, (targetW / estW) * 100));
    baris.push(`/F1 ${angka(fontPt)} Tf ${angka(tz)} Tz 1 0 0 1 ${angka(tx)} ${angka(ty)} Tm (${teks}) Tj`);
    ada = true;
  }
  baris.push('ET');
  return ada ? baris.join('\n') : '';
}

/* Tulis PDF 1.4 lengkap.
   halaman[i] = {
     pxW, pxH, jpeg (Uint8Array),
     ocrItems?: [{ str, eol, box: {x,y,w,h} }]   // untuk Searchable PDF!
   }
   opsi = {
     judul, penulis, kertas: 'a4'|'f4'|'letter'|'asli',
     orientasi: 'auto'|'potret'|'lanskap', marginPt: 18,
     nomorHalaman: true, searchable: true
   } */
export function tulisPdfDokumen(halaman, opsi = {}) {
  if (!Array.isArray(halaman) || halaman.length === 0) throw new Error('Tidak ada halaman untuk diekspor.');
  const objek = [null, null]; /* 1=Catalog, 2=Pages */
  const tambah = isi => { objek.push(isi); return objek.length; };

  const fontId = tambah('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const kids = [];
  let totalKataTeks = 0;

  for (let idx = 0; idx < halaman.length; idx++) {
    const h = halaman[idx];
    if (!(h.pxW > 0 && h.pxH > 0) || !(h.jpeg && h.jpeg.length > 0)) {
      throw new Error(`Halaman ${idx + 1} tidak valid atau kosong.`);
    }
    const lay = hitungTataLetakHalaman(h.pxW, h.pxH, opsi);
    const imgId = tambah({
      kamus: `<< /Type /XObject /Subtype /Image /Width ${h.pxW} /Height ${h.pxH} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${h.jpeg.length} >>`,
      data: h.jpeg,
    });

    const cmds = [];
    /* Gambar diletakkan di depan/belakang: lapis teks 3 Tr tak terlihat tetap bisa dicari & disalin di atas/bawah */
    if (opsi.searchable !== false && Array.isArray(h.ocrItems) && h.ocrItems.length) {
      const layer = bangunLapisTeksOcr(h.ocrItems, lay.dx, lay.dy, lay.dw, lay.dh);
      if (layer) {
        cmds.push(layer);
        totalKataTeks += h.ocrItems.length;
      }
    }
    cmds.push(`q ${angka(lay.dw)} 0 0 ${angka(lay.dh)} ${angka(lay.dx)} ${angka(lay.dy)} cm /Im${imgId} Do Q`);

    if (opsi.nomorHalaman) {
      const labelHal = `${idx + 1} / ${halaman.length}`;
      const tx = lay.pw / 2 - labelHal.length * 2.5;
      cmds.push(`BT 0 Tr 0.45 0.45 0.45 rg /F1 8.5 Tf 1 0 0 1 ${angka(tx)} 8 Tm (${labelHal}) Tj ET`);
    }

    const kontenBytes = enc.encode(cmds.join('\n'));
    const kontenId = tambah({ kamus: `<< /Length ${kontenBytes.length} >>`, data: kontenBytes });
    const pageId = tambah(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${angka(lay.pw)} ${angka(lay.ph)}] ` +
      `/Resources << /XObject << /Im${imgId} ${imgId} 0 R >> /Font << /F1 ${fontId} 0 R >> >> ` +
      `/Contents ${kontenId} 0 R >>`
    );
    kids.push(pageId);
  }

  const infoId = tambah(
    `<< /Title ${teksPdfUtf16(String(opsi.judul || 'Dokumen Hara'))} ` +
    `/Author ${teksPdfUtf16(String(opsi.penulis || 'Hara Document Scanner'))} ` +
    `/Creator ${teksPdfUtf16('Hara Document Scanner (Offline)')} ` +
    `/Producer ${teksPdfUtf16('Hara PDF 1.4 Engine')} >>`
  );

  objek[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objek[1] = `<< /Type /Pages /Kids [${kids.map(i => i + ' 0 R').join(' ')}] /Count ${kids.length} >>`;

  const bagian = [];
  let pos = 0;
  const pushBytes = b => { bagian.push(b); pos += b.length; };
  const pushStr = s => pushBytes(enc.encode(s));

  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
                            0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const offset = [];
  for (let i = 0; i < objek.length; i++) {
    const no = i + 1;
    offset[no] = pos;
    const o = objek[i];
    if (typeof o === 'string') {
      pushStr(`${no} 0 obj\n${o}\nendobj\n`);
    } else {
      pushStr(`${no} 0 obj\n${o.kamus}\nstream\n`);
      pushBytes(o.data);
      pushStr('\nendstream\nendobj\n');
    }
  }
  const xrefPos = pos;
  let xref = `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n`;
  for (let no = 1; no <= objek.length; no++) {
    xref += String(offset[no]).padStart(10, '0') + ' 00000 n \n';
  }
  pushStr(xref);
  pushStr(`trailer\n<< /Size ${objek.length + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const keluar = new Uint8Array(pos);
  let p = 0;
  for (const b of bagian) { keluar.set(b, p); p += b.length; }
  return { bytes: keluar, ukuran: keluar.length, jumlahHalaman: halaman.length, totalKataTeks };
}

/* Susun 2 gambar kartu identitas (Depan & Belakang) ke 1 halaman A4 portrait di kanvas */
export function susunKtpA4Kanvas(imgDepan, imgBelakang, { lebar = 1240, tinggi = 1754 } = {}) {
  const c = document.createElement('canvas');
  c.width = lebar;
  c.height = tinggi;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, lebar, tinggi);
  const kartuW = lebar * 0.62;
  const kartuH = kartuW * (53.98 / 85.6); /* rasio standar kartu ID ISO/IEC 7810 ID-1 */
  const cx = (lebar - kartuW) / 2;
  const gambarSatu = (img, y) => {
    if (!img) return;
    ctx.save();
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 2;
    ctx.drawImage(img, cx, y, kartuW, kartuH);
    ctx.strokeRect(cx, y, kartuW, kartuH);
    ctx.restore();
  };
  gambarSatu(imgDepan, tinggi * 0.16);
  gambarSatu(imgBelakang, tinggi * 0.52);
  return c;
}

/* Kompresi adaptif untuk memenuhi target ukuran file PDF (≤200KB, ≤500KB, ≤1MB, ≤2MB).
   renderFn(skala, kualitas) harus mengembalikan { halaman: [{ pxW, pxH, jpeg, ocrItems }] }. */
export async function eksporPdfTargetUkuran(renderFn, opsi = {}) {
  const target = TARGET_UKURAN_BYTE[opsi.targetUkuran || 'asli'] || 0;
  if (!target) {
    const hal = await renderFn(1, Number(opsi.kualitasJpeg) || 0.84);
    return { ...tulisPdfDokumen(hal, opsi), skalaAkhir: 1, kualitasAkhir: Number(opsi.kualitasJpeg) || 0.84 };
  }
  const percobaan = [
    [1.0, 0.80], [1.0, 0.66], [0.85, 0.60], [0.72, 0.54],
    [0.62, 0.48], [0.52, 0.42], [0.42, 0.36],
  ];
  let terakhir = null;
  for (const [skala, kualitas] of percobaan) {
    const hal = await renderFn(skala, kualitas);
    const pdf = tulisPdfDokumen(hal, opsi);
    terakhir = { ...pdf, skalaAkhir: skala, kualitasAkhir: kualitas, targetTerpenuhi: pdf.ukuran <= target };
    if (pdf.ukuran <= target) return terakhir;
  }
  return terakhir;
}
