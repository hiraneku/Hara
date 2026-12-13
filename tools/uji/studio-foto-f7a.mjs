/* Uji Fase 7A Studio Foto (F7.1 – F7.5):
   - F7.1: Point Color Pro (CIE Lab ΔE, isolasi warna vs warna kulit, resep & panel)
   - F7.2: Real Film Emulation (True Halation + Organic 3-Layer Film Grain)
   - F7.3: Frequency Separation Retouch (LF smoothing + HF pore preservation)
   - F7.4: Multi-Frame Computational Photography (HDR Mertens, Focus Stack, Crowd Remover)
   - F7.5: Format Kamera Pro (TIFF/DNG IFD+SubIFD JPEG extractor, Bayer RGGB demosaic, HEIC)
   - I18n simetri EN & JA */

import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div><div id="toast"></div></body></html>', {
  url: 'https://hiraneku.github.io/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

const {
  resepAwal, normalisasiResep, buatPointColor, tabAktifBerisiEdit, resetBagianResep,
} = await import('../../docs/foto/logika.js');
const {
  rgbKeLab, terapkanPointColorData, terapkanHalationData,
  terapkanGrainFilmOrganikData, terapkanFrequencySeparationData,
} = await import('../../docs/foto/film-darkroom.js');
const {
  gabungHdrMertens, gabungFocusStack, gabungCrowdRemover,
} = await import('../../docs/foto/multi-frame.js');
const {
  deteksiFormatPro, ekstrakJpegDariTiffRaw, demosaicBayerRggb,
} = await import('../../docs/foto/format-pro.js');
const { renderPanelHsl } = await import('../../docs/foto/panel-pro.js');
const { renderPanelEfek } = await import('../../docs/foto/panel-fase4.js');
const { renderPanelRetouch } = await import('../../docs/foto/panel-fase3.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('Uji Studio Foto Fase 7A (F7.1 – F7.5):');

/* 1. F7.1 Point Color Pro */
uji('F7.1 Point Color Pro (CIE Lab ΔE) menggeser warna target tanpa merusak warna kulit', () => {
  const labMerah = rgbKeLab(220, 38, 38);
  const labMerahTua = rgbKeLab(195, 42, 42);
  const labBiru = rgbKeLab(37, 99, 235);
  const dDekat = Math.hypot(labMerah[0] - labMerahTua[0], labMerah[1] - labMerahTua[1], labMerah[2] - labMerahTua[2]);
  const dJauh = Math.hypot(labMerah[0] - labBiru[0], labMerah[1] - labBiru[1], labMerah[2] - labBiru[2]);
  assert.ok(dDekat < dJauh * 0.25, 'Jarak CIE Lab warna mirip harus jauh lebih kecil');

  /* Kanvas 4x2: kiri merah (#dc2626), kanan kulit (#e2b091) */
  const w = 4, h = 2;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (x < 2) { data[i] = 220; data[i + 1] = 38; data[i + 2] = 38; data[i + 3] = 255; }
      else       { data[i] = 226; data[i + 1] = 176; data[i + 2] = 145; data[i + 3] = 255; }
    }
  }
  const pc = buatPointColor('#dc2626', { rentang: 40, hue: 120, sat: 10, lum: 0 });
  terapkanPointColorData(data, w, h, [pc]);

  /* Piksel merah (0,0) harus bergeser ke hijau (G > R) */
  assert.ok(data[1] > data[0] + 50, `Merah harus bergeser ke hijau, dapat R=${data[0]} G=${data[1]} B=${data[2]}`);
  /* Piksel kulit (3,0) harus tetap terjaga */
  const iKulit = 3 * 4;
  assert.ok(Math.abs(data[iKulit] - 226) <= 6 && Math.abs(data[iKulit + 1] - 176) <= 6,
    `Warna kulit tidak boleh berubah drastis, dapat RGB=(${data[iKulit]},${data[iKulit + 1]},${data[iKulit + 2]})`);

  /* Resep & panel Point Color */
  const r = resepAwal();
  r.efek.pointColor.push(pc);
  const norm = normalisasiResep(r);
  assert.equal(norm.efek.pointColor.length, 1);
  assert.equal(tabAktifBerisiEdit(norm).hsl, true);
  const html = renderPanelHsl(norm, { hslMode: 'point', pointColorId: pc.id });
  assert.ok(html.includes('data-ft-pc-tambah') && html.includes('data-ft-pc-pipet'));
  const reset = resetBagianResep(norm, 'hsl');
  assert.equal(reset.efek.pointColor.length, 0);
});

/* 2. F7.2 Real Film Emulation (True Halation & Organic 3-Layer Film Grain) */
uji('F7.2 True Halation memancarkan pendaran merah-oranye di sekitar sorotan terang', () => {
  const w = 24, h = 24;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 18; data[i + 1] = 18; data[i + 2] = 22; data[i + 3] = 255;
  }
  /* Lampu terang 4x4 di tengah */
  for (let y = 10; y < 14; y++) {
    for (let x = 10; x < 14; x++) {
      const i = (y * w + x) * 4;
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
    }
  }
  terapkanHalationData(data, w, h, 85, 200, 6);
  /* Piksel tepat di samping lampu (x=15, y=12) harus naik merah jauh lebih besar dari biru */
  const iTepi = (12 * w + 15) * 4;
  const dR = data[iTepi] - 18;
  const dB = data[iTepi + 2] - 22;
  assert.ok(dR > 15 && dR > dB * 2, `Halation harus didominasi merah-oranye, dapat ΔR=${dR} ΔB=${dB}`);
});

uji('F7.2 Organic 3-Layer Film Grain puncak di midtone & lembut di hitam/putih ekstrem', () => {
  const w = 32, h = 16;
  const ujiVarians = baseVal => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = baseVal; data[i + 1] = baseVal; data[i + 2] = baseVal; data[i + 3] = 255;
    }
    terapkanGrainFilmOrganikData(data, w, h, 80, 2, 30);
    let dev = 0;
    for (let i = 0; i < data.length; i += 4) dev += Math.abs(data[i] - baseVal);
    return dev / (w * h);
  };
  const vMid = ujiVarians(128);
  const vGelap = ujiVarians(4);
  const vTerang = ujiVarians(252);
  assert.ok(vMid > 4, `Midtone harus memiliki butiran film nyata, dapat ${vMid.toFixed(2)}`);
  assert.ok(vMid > vGelap * 2 && vMid > vTerang * 2,
    `Midtone (${vMid.toFixed(2)}) harus lebih berbutir dibanding hitam (${vGelap.toFixed(2)}) & sorotan (${vTerang.toFixed(2)})`);

  const html = renderPanelEfek(resepAwal(), { efekSub: 'leak' });
  assert.ok(html.includes('halasiKuat') && html.includes('grainFilmKuat'));
});

/* 3. F7.3 Frequency Separation Retouch */
uji('F7.3 Frequency Separation meratakan warna kulit (LF) sambil mempertahankan detail pori (HF)', () => {
  const w = 24, h = 16;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      /* Warna kulit belang lembut (LF: sisi kiri lebih gelap 185, sisi kanan 215) + pori halus (HF: ±8) */
      const baseR = x < 12 ? 190 : 216;
      const pori = ((x + y) & 1) ? 8 : -8;
      data[i] = baseR + pori;
      data[i + 1] = 148 + pori;
      data[i + 2] = 122 + pori;
      data[i + 3] = 255;
    }
  }
  const sebelumBedaPori = Math.abs(data[(8 * w + 6) * 4] - data[(8 * w + 7) * 4]);
  terapkanFrequencySeparationData(data, w, h, { ratakan: 85, tekstur: 25, seluruhFoto: true });
  const sesudahBedaPori = Math.abs(data[(8 * w + 6) * 4] - data[(8 * w + 7) * 4]);
  /* Detail HF pori harus tetap terjaga/teramplifikasi (>= 80% dari semula) */
  assert.ok(sesudahBedaPori >= sebelumBedaPori * 0.8,
    `Detail pori HF harus terjaga (sebelum=${sebelumBedaPori}, sesudah=${sesudahBedaPori})`);

  const html = renderPanelRetouch(resepAwal(), { retouchSub: 'wajah-ai' });
  assert.ok(html.includes('fsRatakan') && html.includes('fsTekstur') && html.includes('data-ft-fs-seluruh'));
});

/* 4. F7.4 Multi-Frame Computational Photography */
uji('F7.4 HDR Exposure Fusion (Mertens) menggabungkan eksposur gelap & terang tanpa klipping', () => {
  const w = 16, h = 16, n = w * h * 4;
  const fGelap = new Uint8ClampedArray(n);
  const fTerang = new Uint8ClampedArray(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const pola = ((x + y) & 1) ? 16 : -16;
      /* Kiri = area bayangan (terbaca di fTerang); Kanan = area langit (terbaca di fGelap) */
      if (x < 8) {
        fGelap[i] = fGelap[i + 1] = fGelap[i + 2] = 5;
        fTerang[i] = fTerang[i + 1] = fTerang[i + 2] = 130 + pola;
      } else {
        fGelap[i] = fGelap[i + 1] = fGelap[i + 2] = 130 + pola;
        fTerang[i] = fTerang[i + 1] = fTerang[i + 2] = 254;
      }
      fGelap[i + 3] = fTerang[i + 3] = 255;
    }
  }
  const hdr = gabungHdrMertens([fGelap, fTerang], w, h);
  const kiriLuma = hdr[(8 * w + 3) * 4];
  const kananLuma = hdr[(8 * w + 12) * 4];
  assert.ok(kiriLuma > 60 && kiriLuma < 200, `Area bayangan harus terangkat, dapat ${kiriLuma}`);
  assert.ok(kananLuma > 60 && kananLuma < 210, `Area sorotan harus pulih detailnya, dapat ${kananLuma}`);
});

uji('F7.4 Focus Stacking memilih sisi tajam dari masing-masing frame', () => {
  const w = 20, h = 16, n = w * h * 4;
  const fA = new Uint8ClampedArray(n);
  const fB = new Uint8ClampedArray(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const tajam = ((x + y) & 1) ? 210 : 50;
      if (x < 10) {
        fA[i] = fA[i + 1] = fA[i + 2] = tajam;
        fB[i] = fB[i + 1] = fB[i + 2] = 130;
      } else {
        fA[i] = fA[i + 1] = fA[i + 2] = 130;
        fB[i] = fB[i + 1] = fB[i + 2] = tajam;
      }
      fA[i + 3] = fB[i + 3] = 255;
    }
  }
  const fokus = gabungFocusStack([fA, fB], w, h);
  const kontrasKiri = Math.abs(fokus[(8 * w + 4) * 4] - fokus[(8 * w + 5) * 4]);
  const kontrasKanan = Math.abs(fokus[(8 * w + 14) * 4] - fokus[(8 * w + 15) * 4]);
  assert.ok(kontrasKiri > 100 && kontrasKanan > 100,
    `Kedua sisi harus tajam setelah Focus Stacking (kiri=${kontrasKiri}, kanan=${kontrasKanan})`);
});

uji('F7.4 Crowd Remover (Median Stack) menghapus objek bergerak 100%', () => {
  const w = 8, h = 8, n = w * h * 4;
  const buatFrame = adaTuris => {
    const f = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i += 4) {
      f[i] = 100; f[i + 1] = 140; f[i + 2] = 180; f[i + 3] = 255;
    }
    if (adaTuris) {
      const t = (4 * w + 4) * 4;
      f[t] = 250; f[t + 1] = 20; f[t + 2] = 20;
    }
    return f;
  };
  const hasil = gabungCrowdRemover([
    buatFrame(false), buatFrame(true), buatFrame(false), buatFrame(false), buatFrame(false),
  ], w, h);
  const t = (4 * w + 4) * 4;
  assert.deepEqual([hasil[t], hasil[t + 1], hasil[t + 2]], [100, 140, 180]);
});

/* 5. F7.5 Format Kamera Pro (TIFF/DNG, Bayer RGGB, HEIC) */
uji('F7.5 Deteksi format RAW/DNG/HEIC, ekstraksi embedded full-res JPEG TIFF, & Bayer demosaic', () => {
  /* Magic bytes HEIC */
  const heicBuf = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0]).buffer;
  assert.equal(deteksiFormatPro(heicBuf, 'foto.heic'), 'heic');

  /* Bangun TIFF/DNG sintetis dengan IFD0 (thumbnail 100B) & SubIFD (full JPEG 300B) */
  const buf = new ArrayBuffer(1024);
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  u8[0] = 0x49; u8[1] = 0x49; dv.setUint16(2, 42, true); dv.setUint32(4, 8, true);
  /* IFD0 di offset 8: 3 entri (0x0201=thumbOff, 0x0202=thumbLen, 0x014a=SubIFD) */
  const tulisTag = (off, tag, tipe, cnt, val) => {
    dv.setUint16(off, tag, true); dv.setUint16(off + 2, tipe, true);
    dv.setUint32(off + 4, cnt, true); dv.setUint32(off + 8, val, true);
  };
  dv.setUint16(8, 3, true);
  tulisTag(10, 0x0201, 4, 1, 200);
  tulisTag(22, 0x0202, 4, 1, 100);
  tulisTag(34, 0x014a, 4, 1, 80);
  dv.setUint32(46, 0, true);
  /* SubIFD di offset 80: 2 entri (JPEG penuh 300B di offset 400) */
  dv.setUint16(80, 2, true);
  tulisTag(82, 0x0201, 4, 1, 400);
  tulisTag(94, 0x0202, 4, 1, 300);
  dv.setUint32(106, 0, true);
  /* Marker JPEG di offset 200 (100B) & offset 400 (300B) */
  u8[200] = 0xff; u8[201] = 0xd8; u8[298] = 0xff; u8[299] = 0xd9;
  u8[400] = 0xff; u8[401] = 0xd8; u8[402] = 0xee; u8[698] = 0xff; u8[699] = 0xd9;

  assert.equal(deteksiFormatPro(buf, 'IMG_001.DNG'), 'dng-raw');
  const jpg = ekstrakJpegDariTiffRaw(buf);
  assert.ok(jpg instanceof Uint8Array);
  assert.equal(jpg.length, 300, 'Harus memilih embedded JPEG terbesar (SubIFD 300B, bukan thumbnail 100B)');
  assert.equal(jpg[0], 0xff); assert.equal(jpg[1], 0xd8); assert.equal(jpg[2], 0xee);

  /* Bayer RGGB Demosaicing */
  const raw = new Uint16Array(16 * 16);
  raw.fill(32768);
  const rgba = demosaicBayerRggb(raw, 16, 16, 65535);
  assert.equal(rgba.length, 16 * 16 * 4);
  assert.equal(rgba[3], 255);
  assert.ok(rgba[0] > 160 && rgba[0] < 210, `Gamma sRGB dari linear 0.5 harus ~188, dapat ${rgba[0]}`);
});

/* 6. I18n Simetri EN & JA */
uji('Terjemahan EN & JA lengkap untuk seluruh kunci baru Fase 7A', () => {
  const kunci = [
    'Point Color', 'Tambah Warna', 'Pilih di Foto', 'Rentang Presisi', 'Geser Hue',
    'True Halation Film', 'Organic Film Grain', 'Ambang Halasi', 'Radius Halasi',
    'Frequency Separation (Kulit & Pori)', 'Ratakan Warna Kulit', 'Tekstur Pori (HF)',
    'Tumpuk HDR / Stack', 'HDR Exposure Fusion', 'Focus Stacking (Tajam Penuh)',
    'Hapus Keramaian (Median)', 'RAW / DNG dibuka (Pratinjau resolusi penuh)',
  ];
  for (const k of kunci) {
    assert.ok(EN[k], `EN kurang kunci: ${k}`);
    assert.ok(JA[k], `JA kurang kunci: ${k}`);
  }
});

console.log(`Semua ${lulus} uji Studio Foto Fase 7A LULUS!`);
