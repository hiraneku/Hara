/* QR & Barcode Toolkit — Generator QR Kustom v1–40 (ECC L/M/Q/H), Scanability Guard, SVG & HD PNG.
   Menggunakan docs/vendor/qrcode/qrcode.mjs (MIT, Kazuhiko Arase) + TextEncoder UTF-8 murni. */

import qrcode from '../vendor/qrcode/qrcode.mjs?v=20261215162703';

/* Pakai UTF-8 penuh agar Bahasa Indonesia, Jepang, aksen & emoji tidak rusak saat di-encode. */
qrcode.stringToBytes = str => Array.from(new TextEncoder().encode(String(str ?? '')));

const ECC_ORDER = ['L', 'M', 'Q', 'H'];
const ECC_CAPACITY = { L: 0.07, M: 0.15, Q: 0.25, H: 0.30 };

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/* Escape XML/SVG aman agar label & dataUrl tidak pernah menyisipkan injeksi SVG */
function escXml(s = '') {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitasiWarna(w, fallback = '#111827') {
  const s = String(w || '').trim();
  if (/^#[0-9a-f]{3,8}$/i.test(s)) return s;
  if (/^rgba?\([\d.,\s%]+\)$/i.test(s)) return s;
  return fallback;
}

function sanitasiLogoUrl(url = '') {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^data:image\/(?:png|jpeg|jpg|webp|svg\+xml);base64,/i.test(s)) return s;
  return '';
}

function hexKeRgb(hex = '#000000') {
  const s = String(hex || '').trim().replace('#', '');
  const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(full)) return [17, 24, 39];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function luminansiRelatif(hex) {
  const [r, g, b] = hexKeRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/* Rasio kontras WCAG 2.1 (1.0 – 21.0) */
export function hitungRasioKontras(warnaDepan = '#111827', warnaLatar = '#ffffff') {
  const l1 = luminansiRelatif(warnaDepan);
  const l2 = luminansiRelatif(warnaLatar);
  const terang = Math.max(l1, l2);
  const gelap = Math.min(l1, l2);
  return Math.round(((terang + 0.05) / (gelap + 0.05)) * 100) / 100;
}

/* Apakah modul (r, c) bagian dari 3 finder pattern (7x7 sudut kiri-atas, kanan-atas, kiri-bawah)? */
function diDalamFinder(r, c, N) {
  return (r < 7 && c < 7) || (r < 7 && c >= N - 7) || (r >= N - 7 && c < 7);
}

/* Buat matriks boolean QR versi 1–40 dengan koreksi error L/M/Q/H. */
export function buatMatriksQr(teks, { ecc = 'M', minVersion = 0 } = {}) {
  const str = String(teks || 'https://hara.app');
  const lvl = ECC_ORDER.includes(String(ecc).toUpperCase()) ? String(ecc).toUpperCase() : 'M';
  const qr = qrcode(minVersion || 0, lvl);
  qr.addData(str, 'Byte');
  qr.make();
  const N = qr.getModuleCount();
  const matriks = [];
  for (let r = 0; r < N; r++) {
    const baris = [];
    for (let c = 0; c < N; c++) baris.push(Boolean(qr.isDark(r, c)));
    matriks.push(baris);
  }
  return matriks;
}

/* Audit keterbacaan real-time agar QR kustom tetap terjamin mudah dipindai kamera lain */
export function evaluasiScanability({
  warnaDepan = '#111827',
  warnaGradasi = '',
  warnaLatar = '#ffffff',
  margin = 4,
  ecc = 'M',
  pakaiLogo = false,
  rasioLogo = 0.2,
  transparan = false,
  ukuranModul = 25,
} = {}) {
  const masalah = [];
  let skor = 100;
  const lat = transparan ? '#ffffff' : warnaLatar;
  const kontras = hitungRasioKontras(warnaDepan, lat);
  const kontras2 = warnaGradasi ? hitungRasioKontras(warnaGradasi, lat) : kontras;
  const kontrasMin = Math.min(kontras, kontras2);
  const gelapLatar = luminansiRelatif(lat) < luminansiRelatif(warnaDepan);

  if (gelapLatar) {
    skor -= 20;
    masalah.push('Warna QR lebih terang dari latar (inverted). Beberapa kamera lama sulit membaca.');
  }
  if (kontrasMin < 2.5) {
    skor -= 50;
    masalah.push(`Kontras sangat rendah (${kontrasMin}:1). Perkuat perbedaan warna depan & latar.`);
  } else if (kontrasMin < 4.5) {
    skor -= 22;
    masalah.push(`Kontras agak rendah (${kontrasMin}:1). Direkomendasikan ≥ 4.5:1.`);
  }
  if (margin < 2) {
    skor -= 28;
    masalah.push('Quiet zone (margin) terlalu sempit. Gunakan minimal 3–4 modul agar cepat terbaca.');
  } else if (margin < 3) {
    skor -= 10;
    masalah.push('Margin agak tipis — 4 modul paling aman untuk dicetak.');
  }
  if (pakaiLogo) {
    const luasPct = Math.round(rasioLogo * rasioLogo * 100);
    if (ecc !== 'H' && ecc !== 'Q') {
      skor -= 25;
      masalah.push('ECC rendah saat memakai logo. Otomatis naikkan ke Level H (30%).');
    }
    if (luasPct > 10) {
      skor -= 25;
      masalah.push(`Logo terlalu besar (~${luasPct}% area). Perkecil ke ≤ 24% lebar QR.`);
    }
  }
  if (transparan) {
    skor -= 8;
    masalah.push('Latar transparan: pastikan ditempel di permukaan terang agar tetap mudah dipindai.');
  }
  if (ukuranModul >= 81) {
    skor -= 8;
    masalah.push('Payload cukup panjang sehingga titik QR padat — cetak dengan ukuran lebih besar.');
  }

  skor = clamp(Math.round(skor), 5, 100);
  const tingkat = skor >= 85 ? 'sangat_baik' : (skor >= 65 ? 'baik' : (skor >= 40 ? 'cukup' : 'berisiko'));
  const label = tingkat === 'sangat_baik' ? 'Sangat Mudah Dipindai'
    : (tingkat === 'baik' ? 'Baik & Aman'
      : (tingkat === 'cukup' ? 'Cukup (Perlu Dicek)' : 'Sulit Dipindai'));
  return { skor, tingkat, label, kontras: kontrasMin, ecc: ECC_CAPACITY[ecc] || 0.15, masalah };
}

/* Gambar satu finder pattern (7x7) dengan gaya sudut yang rapi */
function gambarFinder(r0, c0, margin, sel, gayaMata, fillAttr, warnaLatar, transparan) {
  const x = (c0 + margin) * sel;
  const y = (r0 + margin) * sel;
  const w7 = sel * 7;
  const w5 = sel * 5;
  const w3 = sel * 3;
  const rxOut = gayaMata === 'bulat' ? sel * 1.9 : (gayaMata === 'kapsul' ? sel * 1.2 : 0);
  const rxMid = gayaMata === 'bulat' ? sel * 1.3 : (gayaMata === 'kapsul' ? sel * 0.85 : 0);
  const rxIn = gayaMata === 'bulat' ? sel * 1.05 : (gayaMata === 'kapsul' ? sel * 0.65 : 0);
  const cut = transparan ? '#ffffff' : warnaLatar;
  return [
    `<rect x="${x}" y="${y}" width="${w7}" height="${w7}" rx="${rxOut}" fill="${fillAttr}"/>`,
    `<rect x="${x + sel}" y="${y + sel}" width="${w5}" height="${w5}" rx="${rxMid}" fill="${cut}"/>`,
    `<rect x="${x + sel * 2}" y="${y + sel * 2}" width="${w3}" height="${w3}" rx="${rxIn}" fill="${fillAttr}"/>`,
  ].join('');
}

/* Buat SVG QR kustom + Scanability Guard + dataUrl SVG */
export function buatQrKustom(teks, opsi = {}) {
  const isi = String(teks || '').trim() || 'https://hara.app';
  const logoUrl = sanitasiLogoUrl(opsi.logoUrl || '');
  const logoTeks = String(opsi.logoTeks || '').trim().slice(0, 4);
  const pakaiLogo = Boolean(logoUrl || logoTeks);
  const rasioLogo = clamp(Number(opsi.rasioLogo ?? 0.22), 0.14, 0.28);

  /* Auto-bump ECC ke 'H' bila ada logo dan autoEcc aktif (default true) */
  const eccAwal = ECC_ORDER.includes(String(opsi.ecc || 'M').toUpperCase())
    ? String(opsi.ecc || 'M').toUpperCase()
    : 'M';
  const ecc = (pakaiLogo && opsi.autoEcc !== false) ? 'H' : eccAwal;

  const margin = clamp(Math.round(Number(opsi.margin ?? 4)), 1, 6);
  const warnaDepan = sanitasiWarna(opsi.warnaDepan, '#111827');
  const warnaGradasi = opsi.warnaGradasi ? sanitasiWarna(opsi.warnaGradasi, '') : '';
  const warnaLatar = sanitasiWarna(opsi.warnaLatar, '#ffffff');
  const transparan = Boolean(opsi.transparan);
  const gaya = ['kotak', 'bulat', 'titik', 'wajik'].includes(opsi.gaya) ? opsi.gaya
    : (opsi.bulat ? 'bulat' : 'kotak');
  const gayaMata = ['kotak', 'bulat', 'kapsul'].includes(opsi.gayaMata) ? opsi.gayaMata
    : (opsi.bulat ? 'bulat' : 'kotak');
  const labelBawah = String(opsi.labelBawah || '').trim().slice(0, 40);
  const sel = 10;

  let matriks;
  try {
    matriks = buatMatriksQr(isi, { ecc });
  } catch (err) {
    throw new Error(`Isi QR terlalu panjang untuk koreksi error Level ${ecc}: ${err?.message || err}`);
  }
  const N = matriks.length;
  const totalMod = N + margin * 2;
  const lebar = totalMod * sel;
  const tinggiLabel = labelBawah ? 44 : 0;
  const tinggi = lebar + tinggiLabel;

  /* Zona aman logo di tengah (dikosongkan agar kontras bersih) */
  const logoPx = pakaiLogo ? Math.round(N * sel * rasioLogo) : 0;
  const logoPad = pakaiLogo ? Math.max(4, Math.round(sel * 0.6)) : 0;
  const logoLeft = (lebar - logoPx) / 2;
  const logoTop = (lebar - logoPx) / 2;
  const modCenterMin = (N - N * rasioLogo) / 2 - 0.55;
  const modCenterMax = (N + N * rasioLogo) / 2 + 0.55;

  const fillAttr = warnaGradasi ? 'url(#hara-qr-grad)' : warnaDepan;
  const defs = warnaGradasi
    ? `<defs><linearGradient id="hara-qr-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${warnaDepan}"/><stop offset="100%" stop-color="${warnaGradasi}"/></linearGradient></defs>`
    : '';

  const bentuk = [];
  /* Finder pattern selalu tajam & konsisten */
  bentuk.push(gambarFinder(0, 0, margin, sel, gayaMata, fillAttr, warnaLatar, transparan));
  bentuk.push(gambarFinder(0, N - 7, margin, sel, gayaMata, fillAttr, warnaLatar, transparan));
  bentuk.push(gambarFinder(N - 7, 0, margin, sel, gayaMata, fillAttr, warnaLatar, transparan));

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!matriks[r][c] || diDalamFinder(r, c, N)) continue;
      if (pakaiLogo && r >= modCenterMin && r <= modCenterMax && c >= modCenterMin && c <= modCenterMax) continue;
      const x = (c + margin) * sel;
      const y = (r + margin) * sel;
      if (gaya === 'titik') {
        bentuk.push(`<circle cx="${x + sel / 2}" cy="${y + sel / 2}" r="${sel * 0.42}" fill="${fillAttr}"/>`);
      } else if (gaya === 'bulat') {
        bentuk.push(`<rect x="${x + 0.55}" y="${y + 0.55}" width="${sel - 1.1}" height="${sel - 1.1}" rx="3.1" fill="${fillAttr}"/>`);
      } else if (gaya === 'wajik') {
        const cx = x + sel / 2;
        const cy = y + sel / 2;
        const h = sel * 0.48;
        bentuk.push(`<polygon points="${cx},${cy - h} ${cx + h},${cy} ${cx},${cy + h} ${cx - h},${cy}" fill="${fillAttr}"/>`);
      } else {
        /* sedikit overlap 0.08 untuk mencegah garis rambut antar modul di viewer WebKit/SVG */
        bentuk.push(`<rect x="${x}" y="${y}" width="${sel + 0.08}" height="${sel + 0.08}" fill="${fillAttr}"/>`);
      }
    }
  }

  let logoSvg = '';
  if (pakaiLogo) {
    const bgLogo = transparan ? '#ffffff' : warnaLatar;
    logoSvg = `<rect x="${logoLeft - logoPad}" y="${logoTop - logoPad}" width="${logoPx + logoPad * 2}" height="${logoPx + logoPad * 2}" rx="${Math.round(logoPx * 0.22)}" fill="${bgLogo}" stroke="${warnaDepan}" stroke-opacity="0.16" stroke-width="1.5"/>`;
    if (logoUrl) {
      logoSvg += `<image href="${logoUrl}" x="${logoLeft}" y="${logoTop}" width="${logoPx}" height="${logoPx}" preserveAspectRatio="xMidYMid slice"/>`;
    } else {
      logoSvg += `<text x="${lebar / 2}" y="${lebar / 2}" dominant-baseline="central" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="700" font-size="${Math.round(logoPx * 0.56)}" fill="${warnaDepan}">${escXml(logoTeks)}</text>`;
    }
  }

  const labelSvg = labelBawah
    ? `<text x="${lebar / 2}" y="${lebar + 24}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="650" font-size="${clamp(Math.round(lebar * 0.062), 14, 24)}" letter-spacing="0.02em" fill="${warnaDepan}">${escXml(labelBawah)}</text>`
    : '';

  const latarSvg = transparan
    ? ''
    : `<rect width="${lebar}" height="${tinggi}" rx="${Math.round(sel * 1.6)}" fill="${warnaLatar}"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lebar} ${tinggi}" width="${lebar}" height="${tinggi}">${defs}${latarSvg}${bentuk.join('')}${logoSvg}${labelSvg}</svg>`;

  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const scanability = evaluasiScanability({
    warnaDepan, warnaGradasi, warnaLatar, margin, ecc, pakaiLogo, rasioLogo, transparan, ukuranModul: N,
  });

  return {
    svg,
    dataUrl,
    ukuranModul: N,
    versi: Math.round((N - 17) / 4),
    ecc,
    lebar,
    tinggi,
    scanability,
  };
}

/* Ekspor SVG QR ke PNG resolusi tinggi melalui Canvas browser */
export async function svgKePngDataUrl(svgString, ukuranPx = 1024) {
  const s = String(svgString || '');
  if (!s) throw new Error('SVG kosong');
  const mVb = s.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  const vw = mVb ? Number(mVb[1]) : 500;
  const vh = mVb ? Number(mVb[2]) : 500;
  const w = Math.max(256, Math.min(2048, Number(ukuranPx) || 1024));
  const h = Math.round((w * vh) / vw);

  const blob = new Blob([s], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((ok, gagal) => {
      img.onload = ok;
      img.onerror = () => gagal(new Error('Gagal merender SVG ke PNG'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* Kompatibilitas dengan docs/foto/desain-pro.js */
export function buatDataUrlQrCodeSederhana(teks, opsi = {}) {
  const hasil = buatQrKustom(teks, {
    ecc: opsi.ecc || 'M',
    margin: opsi.margin ?? 3,
    warnaDepan: opsi.warnaDepan || '#111827',
    warnaLatar: opsi.warnaLatar || '#ffffff',
    gaya: opsi.bulat ? 'bulat' : 'kotak',
    gayaMata: opsi.bulat ? 'bulat' : 'kotak',
    autoEcc: false,
  });
  return { dataUrl: hasil.dataUrl, ukuranModul: hasil.ukuranModul };
}
