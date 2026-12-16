/* QR & Barcode Toolkit — Decoder Barcode 1D Pure-JS Offline (EAN-13, EAN-8, UPC-A, Code-128, Code-39, ITF).
   Bekerja langsung pada ImageData (RGBA) tanpa WebAssembly/CDN — aman untuk browser & APK tanpa GMS.
   Menggunakan adaptive scanline thresholding, normalisasi run-length, arah maju & mundur, + voting multi-baris. */

import { cekDigitGs1Valid } from './parser.js?v=20261216024527';
import { CODE128_PATTERNS } from './barcode-gen.js?v=20261216024527';

const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const EAN13_PARITY_MAP = {
  LLLLLL: '0', LLGLGG: '1', LLGGLG: '2', LLGGGL: '3', LGLLGG: '4',
  LGGLLG: '5', LGGGLL: '6', LGLGLG: '7', LGLGGL: '8', LGGLGL: '9',
};

const CODE39_REV = {
  nnnwwnwnn:'0',wnnwnnnnw:'1',nnwwnnnnw:'2',wnwwnnnnn:'3',nnnwwnnnw:'4',wnnwwnnnn:'5',nnwwwnnnn:'6',nnnwnnwnw:'7',
  wnnwnnwnn:'8',nnwwnnwnn:'9',wnnnnwnnw:'A',nnwnnwnnw:'B',wnwnnwnnn:'C',nnnnwwnnw:'D',wnnnwwnnn:'E',nnwnwwnnn:'F',
  nnnnnwwnw:'G',wnnnnwwnn:'H',nnwnnwwnn:'I',nnnnwwwnn:'J',wnnnnnnww:'K',nnwnnnnww:'L',wnwnnnnwn:'M',nnnnwnnww:'N',
  wnnnwnnwn:'O',nnwnwnnwn:'P',nnnnnnwww:'Q',wnnnnnwwn:'R',nnwnnnwwn:'S',nnnnwnwwn:'T',wwnnnnnnw:'U',nwwnnnnnw:'V',
  wwwnnnnnn:'W',nwnnwnnnw:'X',wwnnwnnnn:'Y',nwwnwnnnn:'Z',nwnnnnwnw:'-',wwnnnnwnn:'.',nwwnnnwnn:' ',nwnwnwnnn:'$',
  nwnwnnnwn:'/',nwnnnwnwn:'+',nnnwnwnwn:'%',nwnnwnwnn:'*',
};

const ITF_REV = { '00110':'0','10001':'1','01001':'2','11000':'3','00101':'4','10100':'5','01100':'6','00011':'7','10010':'8','01010':'9' };

function polaKeRasio(pola) {
  return pola.split('').map(Number);
}

const C128_RATIOS = CODE128_PATTERNS.map(p => polaKeRasio(p));

function jarakRasio(runs, target) {
  const sumR = runs.reduce((a, b) => a + b, 0);
  const sumT = target.reduce((a, b) => a + b, 0);
  if (sumR <= 0) return Infinity;
  let err = 0;
  let maxSingle = 0;
  for (let i = 0; i < target.length; i++) {
    const d = Math.abs(runs[i] / sumR - target[i] / sumT) * sumT;
    err += d;
    if (d > maxSingle) maxSingle = d;
  }
  return maxSingle > 0.58 ? Infinity : err;
}

/* Ambil baris luminansi grayscale & konversi ke run-length [panjang, ...] mulai dari warna gelap */
function barisKeRuns(imageData, y, metode = 'otsu') {
  const { data, width } = imageData;
  const lum = new Uint8Array(width);
  const offset = y * width * 4;
  let min = 255;
  let max = 0;
  const hist = new Uint32Array(256);
  for (let x = 0; x < width; x++) {
    const p = offset + x * 4;
    const g = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
    lum[x] = g;
    hist[g]++;
    if (g < min) min = g;
    if (g > max) max = g;
  }
  if (max - min < 28) return null; // baris polos tanpa kontras

  let ambang = (min + max) >> 1;
  if (metode === 'otsu') {
    let totalSum = 0;
    for (let t = 0; t < 256; t++) totalSum += t * hist[t];
    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (!wB) continue;
      const wF = width - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (totalSum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > maxVar) { maxVar = between; ambang = t; }
    }
  }

  const runs = [];
  let sedangGelap = lum[0] < ambang;
  let awalGelap = sedangGelap;
  let len = 1;
  for (let x = 1; x < width; x++) {
    const g = lum[x] < ambang;
    if (g === sedangGelap) len++;
    else { runs.push(len); sedangGelap = g; len = 1; }
  }
  runs.push(len);
  /* Pastikan indeks genap (0, 2, 4...) selalu BAR (gelap) */
  if (!awalGelap) runs.shift();
  if (runs.length % 2 === 0) runs.pop(); // buang space akhir
  return runs.length >= 11 ? runs : null;
}

/* Bantu konversi 4 run (bar-space-bar-space atau space-bar-space-bar) ke digit EAN/UPC 7-modul */
function cocokDigitEan(runs4, tabel) {
  const sum = runs4[0] + runs4[1] + runs4[2] + runs4[3];
  if (sum <= 0) return -1;
  const norm = runs4.map(r => (r * 7) / sum);
  let best = -1;
  let bestErr = 1.45;
  for (let d = 0; d < 10; d++) {
    const pat = tabel[d];
    const t = [];
    let cur = pat[0];
    let c = 1;
    for (let k = 1; k < 7; k++) {
      if (pat[k] === cur) c++;
      else { t.push(c); cur = pat[k]; c = 1; }
    }
    t.push(c);
    let err = 0;
    let ok = true;
    for (let k = 0; k < 4; k++) {
      const df = Math.abs(norm[k] - t[k]);
      if (df > 0.65) { ok = false; break; }
      err += df;
    }
    if (ok && err < bestErr) { bestErr = err; best = d; }
  }
  return best;
}

function cobaEan13Upc(runs) {
  /* Cari guard awal 1-1-1, 6 digit kiri (24 run), guard tengah 1-1-1-1-1 (5 run), 6 digit kanan (24 run), guard akhir 1-1-1 (3 run) = 59 run */
  for (let i = 0; i <= runs.length - 59; i += 2) {
    const g0 = runs.slice(i, i + 3);
    if (jarakRasio(g0, [1, 1, 1]) > 1.2) continue;
    const mid = runs.slice(i + 27, i + 32);
    if (jarakRasio(mid, [1, 1, 1, 1, 1]) > 1.6) continue;
    const end = runs.slice(i + 56, i + 59);
    if (jarakRasio(end, [1, 1, 1]) > 1.2) continue;

    let parity = '';
    const digits = [];
    let gagal = false;
    for (let k = 0; k < 6; k++) {
      const seg = runs.slice(i + 3 + k * 4, i + 7 + k * 4);
      const dL = cocokDigitEan(seg, EAN_L);
      const dG = cocokDigitEan(seg, EAN_G);
      if (dL >= 0) { digits.push(dL); parity += 'L'; }
      else if (dG >= 0) { digits.push(dG); parity += 'G'; }
      else { gagal = true; break; }
    }
    if (gagal) continue;
    const first = EAN13_PARITY_MAP[parity];
    if (first === undefined) continue;
    for (let k = 0; k < 6; k++) {
      const seg = runs.slice(i + 32 + k * 4, i + 36 + k * 4);
      const dR = cocokDigitEan(seg, EAN_R);
      if (dR < 0) { gagal = true; break; }
      digits.push(dR);
    }
    if (gagal) continue;
    const full = first + digits.join('');
    if (!cekDigitGs1Valid(full)) continue;
    if (first === '0') return { teks: full.slice(1), format: 'UPC_A', ean13: full };
    return { teks: full, format: 'EAN_13' };
  }
  return null;
}

function cobaEan8(runs) {
  /* 3 + 16 + 5 + 16 + 3 = 43 run */
  for (let i = 0; i <= runs.length - 43; i += 2) {
    if (jarakRasio(runs.slice(i, i + 3), [1, 1, 1]) > 1.2) continue;
    if (jarakRasio(runs.slice(i + 19, i + 24), [1, 1, 1, 1, 1]) > 1.6) continue;
    if (jarakRasio(runs.slice(i + 40, i + 43), [1, 1, 1]) > 1.2) continue;
    const d = [];
    let gagal = false;
    for (let k = 0; k < 4; k++) {
      const v = cocokDigitEan(runs.slice(i + 3 + k * 4, i + 7 + k * 4), EAN_L);
      if (v < 0) { gagal = true; break; }
      d.push(v);
    }
    if (gagal) continue;
    for (let k = 0; k < 4; k++) {
      const v = cocokDigitEan(runs.slice(i + 24 + k * 4, i + 28 + k * 4), EAN_R);
      if (v < 0) { gagal = true; break; }
      d.push(v);
    }
    if (gagal) continue;
    const full = d.join('');
    if (cekDigitGs1Valid(full)) return { teks: full, format: 'EAN_8' };
  }
  return null;
}

function cariKode128(runs6) {
  let best = -1;
  let bestErr = 1.65;
  for (let c = 0; c <= 105; c++) {
    const e = jarakRasio(runs6, C128_RATIOS[c]);
    if (e < bestErr) { bestErr = e; best = c; }
  }
  return best;
}

function cobaCode128(runs) {
  for (let i = 0; i <= runs.length - 19; i += 2) {
    const start = cariKode128(runs.slice(i, i + 6));
    if (start !== 103 && start !== 104 && start !== 105) continue;
    const codes = [start];
    let pos = i + 6;
    let ketemuStop = false;
    while (pos + 7 <= runs.length && codes.length < 64) {
      if (jarakRasio(runs.slice(pos, pos + 7), C128_RATIOS[106]) < 1.9) {
        ketemuStop = true;
        break;
      }
      if (pos + 6 > runs.length) break;
      const c = cariKode128(runs.slice(pos, pos + 6));
      if (c < 0) break;
      codes.push(c);
      pos += 6;
    }
    if (!ketemuStop || codes.length < 3) continue;
    const check = codes[codes.length - 1];
    const data = codes.slice(1, -1);
    let sum = codes[0];
    for (let k = 0; k < data.length; k++) sum += data[k] * (k + 1);
    if (sum % 103 !== check) continue;

    let set = start === 103 ? 'A' : (start === 104 ? 'B' : 'C');
    let teks = '';
    for (const c of data) {
      if (c === 99) { set = 'C'; continue; }
      if (c === 100) { set = 'B'; continue; }
      if (c === 101) { set = 'A'; continue; }
      if (c >= 96 && c <= 105) continue;
      if (set === 'C') teks += String(c).padStart(2, '0');
      else if (set === 'B') teks += String.fromCharCode(c + 32);
      else teks += c < 64 ? String.fromCharCode(c + 32) : '';
    }
    if (teks) return { teks, format: 'CODE_128' };
  }
  return null;
}

function run9KePola39(runs9) {
  const s = [...runs9].sort((a, b) => a - b);
  const batas = (s[5] + s[6]) / 2;
  if (s[6] < s[5] * 1.25) return '';
  return runs9.map(r => (r >= batas ? 'w' : 'n')).join('');
}

function cobaCode39(runs) {
  for (let i = 0; i <= runs.length - 29; i += 2) {
    if (CODE39_REV[run9KePola39(runs.slice(i, i + 9))] !== '*') continue;
    let teks = '';
    let pos = i + 10;
    let ok = false;
    while (pos + 9 <= runs.length && teks.length < 48) {
      const ch = CODE39_REV[run9KePola39(runs.slice(pos, pos + 9))];
      if (!ch) break;
      if (ch === '*') { ok = teks.length > 0; break; }
      teks += ch;
      pos += 10;
    }
    if (ok) return { teks, format: 'CODE_39' };
  }
  return null;
}

function run5KeItf(runs5) {
  const s = [...runs5].sort((a, b) => a - b);
  if (s[3] < s[2] * 1.28) return '';
  const batas = (s[2] + s[3]) / 2;
  return ITF_REV[runs5.map(r => (r >= batas ? '1' : '0')).join('')] || '';
}

function cobaItf(runs) {
  for (let i = 0; i <= runs.length - 17; i += 2) {
    /* Start 1-1-1-1 */
    if (jarakRasio(runs.slice(i, i + 4), [1, 1, 1, 1]) > 1.3) continue;
    let pos = i + 4;
    let teks = '';
    while (pos + 10 <= runs.length && teks.length < 32) {
      const bars = [runs[pos], runs[pos + 2], runs[pos + 4], runs[pos + 6], runs[pos + 8]];
      const spaces = [runs[pos + 1], runs[pos + 3], runs[pos + 5], runs[pos + 7], runs[pos + 9]];
      const d1 = run5KeItf(bars);
      const d2 = run5KeItf(spaces);
      if (!d1 || !d2) break;
      teks += d1 + d2;
      pos += 10;
      if ((pos + 3 === runs.length || runs[pos + 3] >= (runs[pos + 1] + runs[pos + 2]) * 1.5) && jarakRasio(runs.slice(pos, pos + 3), [2, 1, 1]) < 1.35) {
        if (teks.length === 14 && cekDigitGs1Valid(teks)) return { teks, format: 'ITF_14' };
        if (teks.length >= 6) return { teks, format: 'ITF' };
      }
    }
  }
  return null;
}

function pindaiSatuArah(runs) {
  return cobaEan13Upc(runs) || cobaEan8(runs) || cobaCode128(runs) || cobaCode39(runs) || cobaItf(runs);
}

/* Decode barcode 1D dari ImageData RGBA. Mengembalikan { teks, format } atau null. */
export function decodeBarcode1DDariImageData(imageData, { barisUji = 17 } = {}) {
  if (!imageData?.data || !imageData.width || !imageData.height) return null;
  const { height } = imageData;
  const suara = new Map();
  const langkah = Math.max(1, Math.floor(height / (barisUji + 1)));

  for (let y = langkah; y < height - 1; y += langkah) {
    const runs = barisKeRuns(imageData, y, 'otsu');
    if (!runs) continue;
    const hit = pindaiSatuArah(runs) || pindaiSatuArah([...runs].reverse());
    if (!hit) continue;
    const kunci = `${hit.format}|${hit.teks}`;
    const prev = suara.get(kunci) || { ...hit, n: 0 };
    prev.n++;
    suara.set(kunci, prev);
    /* 2 baris sepakat sudah sangat akurat (real-time cepat!) */
    if (prev.n >= 2) return { teks: prev.teks, format: prev.format };
  }

  /* Fallback 1 baris dengan threshold min-max jika gambar berbayang/kecil */
  const yMid = Math.floor(height / 2);
  for (const y of [yMid, Math.max(1, yMid - langkah), Math.min(height - 2, yMid + langkah)]) {
    const runs = barisKeRuns(imageData, y, 'mid');
    if (!runs) continue;
    const hit = pindaiSatuArah(runs) || pindaiSatuArah([...runs].reverse());
    if (hit) return hit;
  }

  if (suara.size) {
    return [...suara.values()].sort((a, b) => b.n - a.n)[0];
  }
  return null;
}
