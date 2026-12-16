/* QR & Barcode Toolkit — Generator Barcode 1D Pure-JS & Lembar Label Cetak.
   Format: EAN-13, EAN-8, UPC-A, Code-128 (Auto B/C), Code-39, ITF-14, Codabar.
   Zero dependency, standar ISO/GS1 dengan check digit otomatis & ekspor SVG vektor bersih. */

import { hitungCekDigitGs1 } from './parser.js?v=20261216013918';

export const FORMAT_BARCODE = Object.freeze([
  { id: 'EAN_13', label: 'EAN-13 (Produk / Buku ISBN)', contoh: '8992761136017' },
  { id: 'EAN_8', label: 'EAN-8 (Kemasan Kecil)', contoh: '96385074' },
  { id: 'UPC_A', label: 'UPC-A (Retail AS/Global)', contoh: '036000291452' },
  { id: 'CODE_128', label: 'Code-128 (Logistik / Teks)', contoh: 'HARA-2026-01' },
  { id: 'CODE_39', label: 'Code-39 (Inventaris)', contoh: 'ASSET-42' },
  { id: 'ITF_14', label: 'ITF-14 (Karton / Gudang)', contoh: '10012345678902' },
  { id: 'CODABAR', label: 'Codabar (Perpustakaan / Lab)', contoh: 'A123456B' },
]);

/* Tabel EAN/UPC */
const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const EAN13_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

/* Tabel Code-39 (9 elemen bergantian bar-space, 'w'=2x atau 'n'=1x) */
const CODE39_MAP = {
  '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw',
  '8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn',
  'G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn','K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww',
  'O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn','U':'wwnnnnnnw','V':'nwwnnnnnw',
  'W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn','Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','$':'nwnwnwnnn',
  '/':'nwnwnnnwn','+':'nwnnnwnwn','%':'nnnwnwnwn','*':'nwnnwnwnn',
};

/* Tabel ITF (2 of 5 interleaved: 5 bar/space per digit) */
const ITF_MAP = ['00110','10001','01001','11000','00101','10100','01100','00011','10010','01010'];

/* Tabel Codabar (7 elemen: bar-space-bar-space-bar-space-bar) */
const CODABAR_MAP = {
  '0':'101010011','1':'101011001','2':'101001011','3':'110010101','4':'101101001',
  '5':'110101001','6':'100101011','7':'100101101','8':'100110101','9':'110100101',
  '-':'101001101','$':'101100101',':':'1101011011','/':'1101101011','.':'1101101101','+':'1011011011',
  'A':'1011001001','B':'1001001011','C':'1010010011','D':'1010011001',
};

/* Tabel resmi Code-128 (ISO/IEC 15417) — 107 pola masing-masing 11 modul (+ Stop 13 modul) */
export const CODE128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
];

function lebarKeBit(pola = '') {
  let out = '';
  for (let i = 0; i < pola.length; i++) {
    out += (i % 2 === 0 ? '1' : '0').repeat(Number(pola[i]));
  }
  return out;
}

function pola39KeBit(pola = '') {
  let out = '';
  for (let i = 0; i < pola.length; i++) {
    const w = pola[i] === 'w' ? 2 : 1;
    out += (i % 2 === 0 ? '1' : '0').repeat(w);
  }
  return out;
}

function sanitasiWarna(w, fallback = '#111827') {
  const s = String(w || '').trim();
  return /^#[0-9a-f]{3,8}$/i.test(s) ? s : fallback;
}

function escXml(s = '') {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* Encode satu nilai menjadi { bitString, teksTampil, format, checkDigit? } */
export function encodeBarcode1D(rawInput, format = 'CODE_128') {
  const fmt = String(format || 'CODE_128').toUpperCase();
  const s = String(rawInput ?? '').trim();
  if (!s) throw new Error('Isi barcode tidak boleh kosong.');

  if (fmt === 'EAN_13') {
    const d = s.replace(/\D/g, '');
    if (d.length !== 12 && d.length !== 13) throw new Error('EAN-13 membutuhkan 12 atau 13 digit angka.');
    const base12 = d.slice(0, 12);
    const cd = hitungCekDigitGs1(base12);
    const full = base12 + cd;
    const parity = EAN13_PARITY[Number(full[0])];
    let bits = '101';
    for (let i = 0; i < 6; i++) {
      const dg = Number(full[i + 1]);
      bits += parity[i] === 'L' ? EAN_L[dg] : EAN_G[dg];
    }
    bits += '01010';
    for (let i = 7; i < 13; i++) bits += EAN_R[Number(full[i])];
    bits += '101';
    return { bitString: bits, teksTampil: full, format: 'EAN_13', checkDigit: cd, diperbaiki: d.length === 13 && d[12] !== cd };
  }

  if (fmt === 'EAN_8') {
    const d = s.replace(/\D/g, '');
    if (d.length !== 7 && d.length !== 8) throw new Error('EAN-8 membutuhkan 7 atau 8 digit angka.');
    const base7 = d.slice(0, 7);
    const cd = hitungCekDigitGs1(base7);
    const full = base7 + cd;
    let bits = '101';
    for (let i = 0; i < 4; i++) bits += EAN_L[Number(full[i])];
    bits += '01010';
    for (let i = 4; i < 8; i++) bits += EAN_R[Number(full[i])];
    bits += '101';
    return { bitString: bits, teksTampil: full, format: 'EAN_8', checkDigit: cd, diperbaiki: d.length === 8 && d[7] !== cd };
  }

  if (fmt === 'UPC_A') {
    const d = s.replace(/\D/g, '');
    if (d.length !== 11 && d.length !== 12) throw new Error('UPC-A membutuhkan 11 atau 12 digit angka.');
    const base11 = d.slice(0, 11);
    const cd = hitungCekDigitGs1(base11);
    const full = base11 + cd;
    let bits = '101';
    for (let i = 0; i < 6; i++) bits += EAN_L[Number(full[i])];
    bits += '01010';
    for (let i = 6; i < 12; i++) bits += EAN_R[Number(full[i])];
    bits += '101';
    return { bitString: bits, teksTampil: full, format: 'UPC_A', checkDigit: cd, diperbaiki: d.length === 12 && d[11] !== cd };
  }

  if (fmt === 'CODE_128') {
    /* Encode subset B untuk ASCII 32..126 (optimalisasi sederhana: Start C jika digit genap >= 6) */
    const codes = [];
    const digitGenap = /^\d{6,}$/.test(s) && s.length % 2 === 0;
    if (digitGenap) {
      codes.push(105); // Start C
      for (let i = 0; i < s.length; i += 2) codes.push(Number(s.slice(i, i + 2)));
    } else {
      codes.push(104); // Start B
      for (let i = 0; i < s.length; i++) {
        const ch = s.charCodeAt(i);
        if (ch < 32 || ch > 126) throw new Error('Code-128 mendukung karakter ASCII standar (spasi hingga ~).');
        codes.push(ch - 32);
      }
    }
    let checksum = codes[0];
    for (let i = 1; i < codes.length; i++) checksum += codes[i] * i;
    codes.push(checksum % 103);
    codes.push(106); // Stop
    const bits = codes.map(c => lebarKeBit(CODE128_PATTERNS[c])).join('');
    return { bitString: bits, teksTampil: s, format: 'CODE_128', checkDigit: String(checksum % 103) };
  }

  if (fmt === 'CODE_39') {
    const up = s.toUpperCase();
    for (const ch of up) {
      if (ch === '*' || !CODE39_MAP[ch]) throw new Error(`Karakter "${ch}" tidak didukung oleh Code-39.`);
    }
    const seq = `*${up}*`;
    const bits = seq.split('').map(ch => pola39KeBit(CODE39_MAP[ch])).join('0');
    return { bitString: bits, teksTampil: up, format: 'CODE_39' };
  }

  if (fmt === 'ITF_14' || fmt === 'ITF') {
    let d = s.replace(/\D/g, '');
    if (fmt === 'ITF_14') {
      if (d.length !== 13 && d.length !== 14) throw new Error('ITF-14 membutuhkan 13 atau 14 digit angka.');
      const base13 = d.slice(0, 13);
      d = base13 + hitungCekDigitGs1(base13);
    } else if (d.length < 2 || d.length % 2 !== 0) {
      throw new Error('ITF membutuhkan jumlah digit genap.');
    }
    let bits = '1010'; // Start
    for (let i = 0; i < d.length; i += 2) {
      const a = ITF_MAP[Number(d[i])];
      const b = ITF_MAP[Number(d[i + 1])];
      for (let k = 0; k < 5; k++) {
        bits += '1'.repeat(a[k] === '1' ? 2 : 1);
        bits += '0'.repeat(b[k] === '1' ? 2 : 1);
      }
    }
    bits += '1101'; // Stop
    return { bitString: bits, teksTampil: d, format: fmt === 'ITF_14' ? 'ITF_14' : 'ITF', checkDigit: fmt === 'ITF_14' ? d.slice(-1) : undefined };
  }

  if (fmt === 'CODABAR') {
    let up = s.toUpperCase();
    if (!/^[ABCD]/.test(up)) up = `A${up}B`;
    for (const ch of up) {
      if (!CODABAR_MAP[ch]) throw new Error(`Karakter "${ch}" tidak didukung oleh Codabar.`);
    }
    const bits = up.split('').map(ch => CODABAR_MAP[ch]).join('0');
    return { bitString: bits, teksTampil: up, format: 'CODABAR' };
  }

  throw new Error(`Format barcode "${format}" belum didukung.`);
}

/* Render SVG barcode 1D vektor tajam + teks manusia + label opsional */
export function buatBarcodeSvg(rawInput, opsi = {}) {
  const encoded = encodeBarcode1D(rawInput, opsi.format || 'CODE_128');
  const bits = encoded.bitString;
  const modW = Math.max(1, Number(opsi.lebarModul ?? 3));
  const tinggiBar = Math.max(40, Number(opsi.tinggiBar ?? 110));
  const quiet = Math.max(10, Number(opsi.quietZone ?? 12)) * modW;
  const padY = 14;
  const tampilTeks = opsi.tampilTeks !== false;
  const tinggiTeks = tampilTeks ? 28 : 0;
  const labelAtas = String(opsi.labelAtas || '').trim().slice(0, 36);
  const tinggiAtas = labelAtas ? 24 : 0;
  const warnaDepan = sanitasiWarna(opsi.warnaDepan, '#111827');
  const warnaLatar = sanitasiWarna(opsi.warnaLatar, '#ffffff');
  const lebar = bits.length * modW + quiet * 2;
  const tinggi = padY + tinggiAtas + tinggiBar + tinggiTeks + padY;

  /* Gabungkan run '1' berurutan menjadi satu <rect> agar SVG ringkas & bebas garis rambut */
  const rects = [];
  let i = 0;
  while (i < bits.length) {
    if (bits[i] !== '1') { i++; continue; }
    let j = i;
    while (j < bits.length && bits[j] === '1') j++;
    rects.push(`<rect x="${quiet + i * modW}" y="${padY + tinggiAtas}" width="${(j - i) * modW}" height="${tinggiBar}" fill="${warnaDepan}"/>`);
    i = j;
  }

  const labelSvg = labelAtas
    ? `<text x="${lebar / 2}" y="${padY + 14}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="13" font-weight="600" fill="${warnaDepan}">${escXml(labelAtas)}</text>`
    : '';
  const teksSvg = tampilTeks
    ? `<text x="${lebar / 2}" y="${padY + tinggiAtas + tinggiBar + 21}" text-anchor="middle" font-family="JetBrains Mono,ui-monospace,monospace" font-size="16" font-weight="600" letter-spacing="0.12em" fill="${warnaDepan}">${escXml(encoded.teksTampil)}</text>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lebar} ${tinggi}" width="${lebar}" height="${tinggi}">`
    + `<rect width="${lebar}" height="${tinggi}" rx="8" fill="${warnaLatar}"/>`
    + labelSvg + rects.join('') + teksSvg
    + `</svg>`;

  return {
    ...encoded,
    svg,
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    lebar,
    tinggi,
  };
}

/* Bangun lembar cetak batch label barcode dalam satu SVG siap cetak (A4 / grid 2 kolom) */
export function buatLembarLabelBarcode(daftar = [], opsi = {}) {
  const kolom = Math.max(1, Math.min(3, Number(opsi.kolom ?? 2)));
  const cellW = 360;
  const cellH = 190;
  const gap = 18;
  const pad = 28;
  const valid = (Array.isArray(daftar) ? daftar : []).slice(0, 30);
  const baris = Math.max(1, Math.ceil(valid.length / kolom));
  const lebar = pad * 2 + kolom * cellW + (kolom - 1) * gap;
  const tinggi = pad * 2 + baris * cellH + (baris - 1) * gap;
  const selSvg = [];

  for (let idx = 0; idx < valid.length; idx++) {
    const item = valid[idx];
    const col = idx % kolom;
    const row = Math.floor(idx / kolom);
    const x = pad + col * (cellW + gap);
    const y = pad + row * (cellH + gap);
    try {
      const bc = buatBarcodeSvg(item.kode, { format: item.format || 'CODE_128', labelAtas: item.label || '', lebarModul: 2, tinggiBar: 86 });
      const inner = bc.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
      const scale = Math.min((cellW - 24) / bc.lebar, (cellH - 20) / bc.tinggi);
      const tx = x + (cellW - bc.lebar * scale) / 2;
      const ty = y + (cellH - bc.tinggi * scale) / 2;
      selSvg.push(`<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="10" fill="#ffffff" stroke="#d4cfc5" stroke-dasharray="5 4"/>`);
      selSvg.push(`<g transform="translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${scale.toFixed(3)})">${inner}</g>`);
    } catch { /* lewati item tak valid */ }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lebar} ${tinggi}" width="${lebar}" height="${tinggi}">`
    + `<rect width="${lebar}" height="${tinggi}" fill="#fbfaf8"/>`
    + selSvg.join('')
    + `</svg>`;
}
