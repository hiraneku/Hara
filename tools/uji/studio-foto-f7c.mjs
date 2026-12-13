/* Uji Fase 7 Bagian 3 Studio Foto (F7.11 – F7.14):
   - F7.11: AI 3D Relight (Surface Normal Map dari Depth Map + Lampu Virtual 3D Directional)
   - F7.12: AI Motion Deblur / Anti-Goyang (Auto Deteksi Sudut + Dekonvolusi Richardson-Lucy)
   - F7.13: AI Reflection, Glare, & Moiré Remover (Dichromatic Glare Recovery + Chroma De-Moiré)
   - F7.14: AI Semantic Photo Search Galeri (Analisis Visual Semantik + Pencarian Bahasa Alami ID/EN)
   - UI Panel & I18n EN/JA */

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

const { resepAwal, normalisasiResep, adaEfekAktif } = await import('../../docs/foto/logika.js');
const {
  hitungSurfaceNormalDariDepth, terapkanRelight3dData,
  deteksiArahGoyangOtomatis, terapkanMotionDeblurData,
  terapkanAntiGlareDanMoireData,
} = await import('../../docs/foto/ai-lanjut.js');
const {
  analisisSemantikDariRgba, cariProyekSemantik,
} = await import('../../docs/foto/ai-cari-galeri.js');
const { renderPanelEfek } = await import('../../docs/foto/panel-fase4.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('Uji Studio Foto Fase 7 Bagian 3 (F7.11 – F7.14):');

/* 1. F7.11 AI 3D Relight */
uji('F7.11 AI 3D Relight menurunkan Surface Normal dari Depth & menyinari sisi menghadap lampu 3D', () => {
  const w = 32, h = 32;
  const depth = new Float32Array(w * h);
  const data = new Uint8ClampedArray(w * h * 4);
  const cx = 16, cy = 16, r = 12;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / r, dy = (y - cy) / r;
      const d2 = dx * dx + dy * dy;
      depth[y * w + x] = d2 < 1 ? Math.sqrt(1 - d2) : 0;
      const i = (y * w + x) * 4;
      data[i] = 120; data[i + 1] = 120; data[i + 2] = 120; data[i + 3] = 255;
    }
  }
  const { nx } = hitungSurfaceNormalDariDepth(depth, w, h, 3.0);
  assert.ok(nx[16 * w + 10] < -0.1, 'Lereng kiri bola harus punya normal menghadap kiri (nx < 0)');
  assert.ok(nx[16 * w + 22] > 0.1, 'Lereng kanan bola harus punya normal menghadap kanan (nx > 0)');

  /* Nyalakan lampu 3D dari sisi kiri */
  terapkanRelight3dData(data, w, h, {
    kuat: 90, x: 0.05, y: 0.5, z: 0.35, ambient: 60, warna: '#ffd8a8', depthFloat: depth,
  });
  const kiriR = data[(16 * w + 10) * 4];
  const kananR = data[(16 * w + 22) * 4];
  assert.ok(kiriR > kananR + 35, `Sisi menghadap lampu kiri (${kiriR}) harus jauh lebih terang dari sisi kanan (${kananR})`);
});

/* 2. F7.12 AI Motion Deblur */
uji('F7.12 AI Motion Deblur mendeteksi arah goyang & memulihkan ketajaman tepi foto goyang', () => {
  const w = 48, h = 24;
  /* Buat gambar asli dengan tepi vertikal tajam di x=24, lalu simulasikan motion blur horizontal 7px */
  const tajam = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) tajam[y * w + x] = x < 24 ? 50 : 210;
  }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -3; k <= 3; k++) acc += tajam[y * w + Math.min(w - 1, Math.max(0, x + k))];
      const v = Math.round(acc / 7);
      const i = (y * w + x) * 4;
      data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
    }
  }
  const sudutAuto = deteksiArahGoyangOtomatis(data, w, h);
  assert.ok(sudutAuto >= 70 && sudutAuto <= 110 || sudutAuto <= 20 || sudutAuto >= 160,
    `Deteksi sudut harus valid (0..180), dapat ${sudutAuto}`);

  const gradSebelum = Math.abs(data[(12 * w + 25) * 4] - data[(12 * w + 23) * 4]);
  terapkanMotionDeblurData(data, w, h, { kuat: 95, panjang: 7, sudut: 0 });
  const gradSesudah = Math.abs(data[(12 * w + 25) * 4] - data[(12 * w + 23) * 4]);
  assert.ok(gradSesudah > gradSebelum * 1.25,
    `Ketajaman tepi harus meningkat setelah dekonvolusi (sebelum=${gradSebelum}, sesudah=${gradSesudah})`);
});

/* 3. F7.13 AI Reflection, Glare, & Moiré Remover */
uji('F7.13 Anti-Silau menekan glare spekular & Anti-Moiré meredam warna pelangi layar tanpa kaburkan luma', () => {
  const w = 24, h = 24;
  /* A. Uji Glare Remover: permukaan hangat (170,110,70) dengan titik silau putih (252,250,248) di tengah */
  const dGlare = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const silau = Math.hypot(x - 12, y - 12) <= 2.5;
      dGlare[i]     = silau ? 252 : 170;
      dGlare[i + 1] = silau ? 250 : 110;
      dGlare[i + 2] = silau ? 248 : 70;
      dGlare[i + 3] = 255;
    }
  }
  const sebelumSilau = dGlare[(12 * w + 12) * 4 + 2];
  terapkanAntiGlareDanMoireData(dGlare, w, h, { glare: 90, moire: 0 });
  const sesudahSilau = dGlare[(12 * w + 12) * 4 + 2];
  assert.ok(sesudahSilau < sebelumSilau - 35,
    `Komponen biru silau putih harus turun drastis (sebelum=${sebelumSilau}, sesudah=${sesudahSilau})`);

  /* B. Uji Anti-Moiré Layar: pola pelangi merah-cyan bergantian di tiap kolom dengan luma tetap ~128 */
  const dMoire = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if ((x & 1) === 0) { dMoire[i] = 175; dMoire[i + 1] = 110; dMoire[i + 2] = 110; }
      else               { dMoire[i] = 85;  dMoire[i + 1] = 150; dMoire[i + 2] = 150; }
      dMoire[i + 3] = 255;
    }
  }
  const kromaSebelum = Math.abs(dMoire[(12 * w + 12) * 4] - dMoire[(12 * w + 12) * 4 + 2]);
  terapkanAntiGlareDanMoireData(dMoire, w, h, { glare: 0, moire: 95 });
  const kromaSesudah = Math.abs(dMoire[(12 * w + 12) * 4] - dMoire[(12 * w + 12) * 4 + 2]);
  assert.ok(kromaSesudah < kromaSebelum * 0.4,
    `Warna pelangi moiré harus teredam > 60% (sebelum=${kromaSebelum}, sesudah=${kromaSesudah})`);
});

/* 4. F7.14 AI Semantic Photo Search Galeri */
uji('F7.14 AI Semantic Photo Search menganalisis foto & mencari dengan bahasa alami ID/EN', () => {
  const buatFoto = fn => {
    const w = 24, h = 24, d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [r, g, b] = fn(x, y, w, h);
        const i = (y * w + x) * 4;
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    return analisisSemantikDariRgba(d, w, h);
  };

  const pSenja = {
    id: 'p1', nama: 'IMG_001.jpg',
    semantik: buatFoto((x, y, w, h) => y < h * 0.45 ? [60, 130, 225] : [235, 130, 55]),
  };
  const pStruk = {
    id: 'p2', nama: 'IMG_002.jpg',
    semantik: buatFoto((x, y) => (y % 4 === 1 && x % 3 === 1) ? [20, 20, 20] : [242, 242, 242]),
  };
  const pMalam = {
    id: 'p3', nama: 'IMG_003.jpg',
    semantik: buatFoto((x, y) => (x === 12 && y === 8) ? [250, 245, 220] : [18, 22, 32]),
  };
  const pPotret = {
    id: 'p4', nama: 'IMG_004.jpg',
    semantik: buatFoto((x, y, w, h) => (x >= 6 && x <= 18 && y >= 6 && y <= 18) ? [210, 150, 120] : [90, 95, 105]),
  };
  const galeri = [pSenja, pStruk, pMalam, pPotret];

  assert.equal(cariProyekSemantik(galeri, 'pantai senja')[0]?.id, 'p1', 'Kueri "pantai senja" harus menempatkan foto Senja di #1');
  assert.equal(cariProyekSemantik(galeri, 'struk belanja')[0]?.id, 'p2', 'Kueri "struk belanja" harus menempatkan foto Dokumen di #1');
  assert.equal(cariProyekSemantik(galeri, 'night city')[0]?.id, 'p3', 'Kueri Inggris "night city" harus menempatkan foto Malam di #1');
  assert.equal(cariProyekSemantik(galeri, 'portrait face')[0]?.id, 'p4', 'Kueri Inggris "portrait face" harus menempatkan foto Potret di #1');
});

/* 5. Resep, Panel UI, & I18n EN/JA */
uji('Resep, Panel Efek Cerdas Fase 7C, & keseimbangan kamus EN/JA lengkap', () => {
  const r = resepAwal();
  r.efek.aiRelightKuat = 65;
  r.efek.aiDeblurKuat = 40;
  r.efek.aiGlareKuat = 35;
  r.efek.aiMoireKuat = 30;
  const norm = normalisasiResep(r);
  assert.equal(adaEfekAktif(norm.efek), true);

  const html = renderPanelEfek(norm, { efekSub: 'cerdas' });
  assert.ok(html.includes('data-ft-ai-relight-preset="golden-side"'));
  assert.ok(html.includes('aiRelightKuat') && html.includes('aiDeblurKuat') && html.includes('aiGlareKuat') && html.includes('aiMoireKuat'));

  const kunci = [
    'AI 3D Relight (Lampu Virtual)', 'Studio Key', 'Golden Side', 'Rim Biru',
    'Anti-Goyang (Deblur)', 'Hapus Silau & Pantulan', 'Anti-Moiré Layar',
    'Cari proyek atau isi foto (senja, struk, potret)…', 'Senja & Pantai', 'Dokumen & Struk',
  ];
  for (const k of kunci) {
    assert.ok(EN[k], `EN kurang kunci: ${k}`);
    assert.ok(JA[k], `JA kurang kunci: ${k}`);
  }
});

console.log(`Semua ${lulus} uji Studio Foto Fase 7 Bagian 3 LULUS!`);
