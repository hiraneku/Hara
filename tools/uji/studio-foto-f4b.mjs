/* Uji Otomatis Studio Foto — Fase 4 Bagian 2 (F4.5–F4.9):
   - F4.5: Efek Optik & Analog (Tilt-Shift/Bokeh Blur, Light Leak, Film Date Stamp)
   - F4.6: Pipet White Balance (Eyedropper kalibrasi Suhu & Tint)
   - F4.7: Watermark Preset Sekali Simpan (1-ketuk di editor, Pola Miring, & otomatis di Batch Edit)
   - F4.8: Kamera di Beranda + Parser EXIF JPEG Biner Murni & Modal Info Foto / EXIF (Privasi GPS)
   - F4.9: Impor / Ekspor Preset Kustom (.json)
   Dijalankan: node tools/uji/studio-foto-f4b.mjs */

import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const verMatch = fs.readFileSync(path.join(ROOT, 'docs/foto/preset.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(`file://${path.join(ROOT, rel)}${V}`);

const html = fs.readFileSync(path.join(ROOT, 'docs/index.html'), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const dom = new JSDOM(html, { url: 'https://hara.local/' });
globalThis.window = dom.window;
globalThis.self = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
dom.window.URL.createObjectURL = () => 'blob:mock-foto-f4b';
dom.window.URL.revokeObjectURL = () => {};
globalThis.URL = dom.window.URL;
globalThis.requestAnimationFrame = fn => { fn(Date.now()); return 1; };
globalThis.cancelAnimationFrame = () => {};

const hasil = [];
function cek(nama, ok, detail = '') {
  hasil.push({ nama, ok: !!ok, detail });
  if (!ok) console.error('GAGAL:', nama, detail);
}

let logTeks = [];
let logLeak = 0;

function buatKonteksMock(canvas) {
  let w = canvas.width || 16;
  let h = canvas.height || 16;
  let buf = new Uint8ClampedArray(Math.max(1, w * h * 4));
  const sinkron = () => {
    const nw = Math.max(1, canvas.width || 1);
    const nh = Math.max(1, canvas.height || 1);
    if (nw !== w || nh !== h) { w = nw; h = nh; buf = new Uint8ClampedArray(w * h * 4); }
  };
  return {
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1,
    lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1,
    globalCompositeOperation: 'source-over', filter: 'none',
    font: '16px sans-serif', textAlign: 'left', textBaseline: 'alphabetic',
    shadowColor: 'transparent', shadowBlur: 0, shadowOffsetY: 0,
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, transform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    arc() {}, ellipse() {}, rect() {}, clip() {},
    createRadialGradient() { return { addColorStop() {} }; },
    clearRect() { sinkron(); buf.fill(0); },
    fillRect() {
      sinkron();
      if (this.globalCompositeOperation === 'screen') logLeak++;
    },
    fill() { sinkron(); }, stroke() {}, strokeRect() {},
    fillText(str) { logTeks.push(String(str)); },
    strokeText() {},
    measureText(str) { return { width: String(str || '').length * 10 }; },
    drawImage(src) {
      sinkron();
      if (src && src._mockCtx) {
        const s = src._mockCtx.getImageData(0, 0, Math.max(1, src.width || 1), Math.max(1, src.height || 1));
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const sx = Math.min(s.width - 1, Math.floor((x / w) * s.width));
            const sy = Math.min(s.height - 1, Math.floor((y / h) * s.height));
            const si = (sy * s.width + sx) * 4;
            const di = (y * w + x) * 4;
            buf[di] = s.data[si]; buf[di + 1] = s.data[si + 1]; buf[di + 2] = s.data[si + 2]; buf[di + 3] = 255;
          }
        }
      } else {
        /* Pola papan catur tajam hitam (10) / putih (245) per 2px untuk membuktikan efek bokeh blur */
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const v = (((x >> 1) + (y >> 1)) & 1) ? 245 : 10;
            const i = (y * w + x) * 4;
            buf[i] = v; buf[i + 1] = v; buf[i + 2] = v; buf[i + 3] = 255;
          }
        }
      }
    },
    getImageData(sx = 0, sy = 0, sw = w, sh = h) {
      sinkron();
      const x0 = Math.max(0, Math.floor(sx));
      const y0 = Math.max(0, Math.floor(sy));
      const cw = Math.max(1, Math.min(w - x0, Math.floor(sw)));
      const ch = Math.max(1, Math.min(h - y0, Math.floor(sh)));
      const out = new Uint8ClampedArray(cw * ch * 4);
      for (let py = 0; py < ch; py++) {
        for (let px = 0; px < cw; px++) {
          const si = ((y0 + py) * w + (x0 + px)) * 4;
          const di = (py * cw + px) * 4;
          out[di] = buf[si]; out[di + 1] = buf[si + 1]; out[di + 2] = buf[si + 2]; out[di + 3] = buf[si + 3];
        }
      }
      return { data: out, width: cw, height: ch };
    },
    putImageData(imgData, dx = 0, dy = 0) {
      sinkron();
      const x0 = Math.floor(dx || 0);
      const y0 = Math.floor(dy || 0);
      for (let py = 0; py < imgData.height; py++) {
        for (let px = 0; px < imgData.width; px++) {
          const tx = x0 + px, ty = y0 + py;
          if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
          const si = (py * imgData.width + px) * 4;
          const di = (ty * w + tx) * 4;
          buf[di] = imgData.data[si]; buf[di + 1] = imgData.data[si + 1]; buf[di + 2] = imgData.data[si + 2]; buf[di + 3] = imgData.data[si + 3];
        }
      }
    },
  };
}

dom.window.HTMLCanvasElement.prototype.getContext = function (type) {
  if (type === '2d') {
    if (!this._mockCtx) this._mockCtx = buatKonteksMock(this);
    return this._mockCtx;
  }
  return null;
};
dom.window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,iVBORw0KGgo=';
dom.window.HTMLCanvasElement.prototype.toBlob = (cb, mime = 'image/jpeg') => cb(new Blob([new Uint8Array([1, 2, 3])], { type: mime }));

class MockImage {
  constructor() {
    this.naturalWidth = 800;
    this.naturalHeight = 600;
    this.width = 800;
    this.height = 600;
    this.complete = true;
  }
  set src(v) { this._src = v; queueMicrotask(() => this.onload && this.onload()); }
  get src() { return this._src; }
}
globalThis.Image = MockImage;
dom.window.Image = MockImage;

const L = await muat('docs/foto/logika.js');
const M = await muat('docs/foto/mesin.js');
const Pr = await muat('docs/foto/preset.js');
const S = await muat('docs/foto/simpan.js');
const Ex = await muat('docs/foto/exif.js');
const layar = await muat('docs/foto/layar.js');
const { fotoModule } = await muat('docs/foto/index.js');
const router = await muat('docs/core/router.js');
const { EN } = await muat('docs/core/bahasa-en.js');
const { JA } = await muat('docs/core/bahasa-ja.js');

/* ── 1. F4.5: Bokeh Radial + Light Leak + Film Date Stamp ── */
const srcCatur = document.createElement('canvas');
srcCatur.width = 64; srcCatur.height = 64;
srcCatur.getContext('2d').drawImage(null);

logTeks = [];
logLeak = 0;
const rEfek = L.resepAwal();
rEfek.efek.bokehJenis = 'radial';
rEfek.efek.bokehKuat = 90;
rEfek.efek.bokehUkuran = 24;
rEfek.efek.leakJenis = 'hangat';
rEfek.efek.leakKuat = 65;
rEfek.efek.tanggalAktif = true;
rEfek.efek.tanggalTeks = "'26 12 12";

const cEfek = document.createElement('canvas');
M.renderKeKanvas(srcCatur, rEfek, cEfek);
const ctxEfek = cEfek.getContext('2d');
/* Di pusat fokus (32,32 vs 34,32): papan catur tetap tajam (selisih > 180) */
const pPusatA = ctxEfek.getImageData(32, 32, 1, 1).data[0];
const pPusatB = ctxEfek.getImageData(34, 32, 1, 1).data[0];
/* Di sudut luar fokus (2,2 vs 4,2): blur mengaburkan papan catur menjadi rata abu-abu (selisih < 60) */
const pSudutA = ctxEfek.getImageData(2, 2, 1, 1).data[0];
const pSudutB = ctxEfek.getImageData(4, 2, 1, 1).data[0];
cek(
  'F4.5 Efek Optik & Analog: Bokeh Radial mengaburkan tepi sambil menjaga pusat tajam + Light Leak & Date Stamp dirender',
  L.adaEfekAktif(rEfek.efek) &&
  Math.abs(pPusatA - pPusatB) > 180 &&
  Math.abs(pSudutA - pSudutB) < 60 &&
  logLeak >= 2 &&
  logTeks.join('').includes("26 12 12"),
  `pusat=${pPusatA}/${pPusatB} sudut=${pSudutA}/${pSudutB} leak=${logLeak} teks=${logTeks.join('')}`
);

/* ── 2. F4.6: Pipet White Balance (kalibrasi matematis akurat) ── */
const wbDingin = L.hitungWhiteBalanceDariRgb(120, 150, 184);
const paramWb = L.gabungParameterEfektif({ ...L.resepAwal(), temperature: wbDingin.temperature, tint: wbDingin.tint }, []);
const [nr, ng, nb] = L.terapkanWarnaPiksel(120 / 255, 150 / 255, 184 / 255, paramWb, 0.5, 0.5, 0, null);
cek(
  'F4.6 Pipet White Balance: piksel kebiruan (120,150,184) dikalibrasi menjadi abu-abu netral (R≈G≈B)',
  wbDingin.temperature > 50 &&
  Math.abs(nr - nb) < 0.03 &&
  Math.abs(ng - (nr + nb) / 2) < 0.03,
  `wb=${JSON.stringify(wbDingin)} -> rgb=${[nr, ng, nb].map(v => v.toFixed(3))}`
);

/* ── 3. F4.7: Watermark Preset Sekali Simpan & Pola Miring ── */
S.simpanWatermarkTersimpan({ teks: '© Hara Studio', posisi: 'pola', warna: '#ffffff', ukuran: 4, opasitas: 50 });
const wmMuat = S.muatWatermarkTersimpan();
logTeks = [];
const rWm = L.resepAwal();
rWm.watermark = { ...wmMuat, aktif: true };
const srcWm = document.createElement('canvas');
srcWm.width = 400; srcWm.height = 400;
srcWm.getContext('2d').drawImage(null);
const cWm = document.createElement('canvas');
M.renderKeKanvas(srcWm, rWm, cWm);
cek(
  'F4.7 Watermark Preset: tersimpan di localStorage & mode Pola Miring merender watermark berulang',
  wmMuat && wmMuat.teks === '© Hara Studio' && wmMuat.posisi === 'pola' &&
  logTeks.filter(x => x === '© Hara Studio').length >= 9,
  `wm=${JSON.stringify(wmMuat)} count=${logTeks.length}`
);

/* ── 4. F4.8: Parser EXIF JPEG Biner Murni Offline ── */
function buatJpegExifMock() {
  /* Bangun JPEG minimal dengan segmen APP1 EXIF Little-Endian valid (Make, Model, ExifIFD, GPS Pointer) */
  const buf = new ArrayBuffer(512);
  const v = new DataView(buf);
  const u8 = new Uint8Array(buf);
  const tulisStr = (off, s) => { for (let i = 0; i < s.length; i++) u8[off + i] = s.charCodeAt(i); u8[off + s.length] = 0; };

  v.setUint16(0, 0xFFD8, false); /* SOI */
  v.setUint16(2, 0xFFE1, false); /* APP1 */
  v.setUint16(4, 480, false);    /* SegLen */
  tulisStr(6, 'Exif');           /* Exif\0\0 */
  const T = 12;                  /* tiffStart */
  v.setUint16(T, 0x4949, false); /* Little-Endian 'II' */
  v.setUint16(T + 2, 42, true);
  v.setUint32(T + 4, 8, true);   /* IFD0 offset = 8 */

  const ifd0 = T + 8;
  v.setUint16(ifd0, 4, true);    /* 4 entri: Make, Model, ExifIFD, GPSIFD */
  /* Entri 0: Make (0x010F) ASCII len=9 @ offset 120 */
  v.setUint16(ifd0 + 2, 0x010F, true); v.setUint16(ifd0 + 4, 2, true); v.setUint32(ifd0 + 6, 9, true); v.setUint32(ifd0 + 10, 120, true);
  /* Entri 1: Model (0x0110) ASCII len=5 @ offset 140 */
  v.setUint16(ifd0 + 14, 0x0110, true); v.setUint16(ifd0 + 16, 2, true); v.setUint32(ifd0 + 18, 5, true); v.setUint32(ifd0 + 22, 140, true);
  /* Entri 2: ExifIFD pointer (0x8769) LONG @ offset 160 */
  v.setUint16(ifd0 + 26, 0x8769, true); v.setUint16(ifd0 + 28, 4, true); v.setUint32(ifd0 + 30, 1, true); v.setUint32(ifd0 + 34, 160, true);
  /* Entri 3: GPS pointer (0x8825) LONG @ offset 360 */
  v.setUint16(ifd0 + 38, 0x8825, true); v.setUint16(ifd0 + 40, 4, true); v.setUint32(ifd0 + 42, 1, true); v.setUint32(ifd0 + 46, 360, true);

  tulisStr(T + 120, 'Fujifilm');
  tulisStr(T + 140, 'X-T5');

  const exifIfd = T + 160;
  v.setUint16(exifIfd, 5, true);
  /* DateTimeOriginal (0x9003) ASCII len=20 @ offset 240 */
  v.setUint16(exifIfd + 2, 0x9003, true); v.setUint16(exifIfd + 4, 2, true); v.setUint32(exifIfd + 6, 20, true); v.setUint32(exifIfd + 10, 240, true);
  /* ISO (0x8827) SHORT = 400 */
  v.setUint16(exifIfd + 14, 0x8827, true); v.setUint16(exifIfd + 16, 3, true); v.setUint32(exifIfd + 18, 1, true); v.setUint16(exifIfd + 22, 400, true);
  /* FNumber (0x829D) RATIONAL = 28/10 @ offset 270 */
  v.setUint16(exifIfd + 26, 0x829D, true); v.setUint16(exifIfd + 28, 5, true); v.setUint32(exifIfd + 30, 1, true); v.setUint32(exifIfd + 34, 270, true);
  /* ExposureTime (0x829A) RATIONAL = 1/250 @ offset 280 */
  v.setUint16(exifIfd + 38, 0x829A, true); v.setUint16(exifIfd + 40, 5, true); v.setUint32(exifIfd + 42, 1, true); v.setUint32(exifIfd + 46, 280, true);
  /* FocalLength (0x920A) RATIONAL = 35/1 @ offset 290 */
  v.setUint16(exifIfd + 50, 0x920A, true); v.setUint16(exifIfd + 52, 5, true); v.setUint32(exifIfd + 54, 1, true); v.setUint32(exifIfd + 58, 290, true);

  tulisStr(T + 240, '2026:12:11 17:30:00');
  v.setUint32(T + 270, 28, true); v.setUint32(T + 274, 10, true);
  v.setUint32(T + 280, 1, true);  v.setUint32(T + 284, 250, true);
  v.setUint32(T + 290, 35, true); v.setUint32(T + 294, 1, true);
  return buf;
}

const ex = Ex.bacaExifDariBuffer(buatJpegExifMock());
cek(
  'F4.8 Parser EXIF Biner JPEG: membaca Kamera, Tanggal, Stempel, ISO, Aperture, Shutter, Fokal, & deteksi GPS',
  ex.adaExif === true &&
  ex.kamera === 'Fujifilm X-T5' &&
  ex.tanggal === '2026-12-11 17:30:00' &&
  ex.tanggalStempel === "'26 12 11" &&
  ex.iso === 'ISO 400' &&
  ex.aperture === 'f/2.8' &&
  ex.shutter === '1/250s' &&
  ex.fokal === '35mm' &&
  ex.adaGps === true,
  JSON.stringify(ex)
);

/* ── 5. F4.9: Ekspor & Impor Preset Kustom (.json) ── */
const simpan1 = Pr.simpanPresetKustom('Senja Kalimantan', { ...L.resepAwal(), temperature: 32, contrast: 18 });
const jsonEkspor = Pr.eksporPresetKustomJson();
Pr.hapusPresetKustom(simpan1.preset.id);
const hasilImpor = Pr.imporPresetKustomJson(jsonEkspor);
const hasilDup = Pr.imporPresetKustomJson(jsonEkspor);
const hasilRusak = Pr.imporPresetKustomJson('{rusak');
const semuaPr = Pr.semuaPreset();
cek(
  'F4.9 Impor/Ekspor Preset Kustom (.json): roundtrip utuh, anti-bentrok nama, & tolak JSON tidak valid',
  simpan1.ok && hasilImpor.ok && hasilImpor.ditambah === 1 &&
  hasilDup.ok && hasilDup.ditambah === 1 &&
  !hasilRusak.ok &&
  semuaPr.some(p => p.nama === 'Senja Kalimantan' && p.nilai.temperature === 32) &&
  semuaPr.some(p => p.nama === 'Senja Kalimantan (2)'),
  `impor=${JSON.stringify(hasilImpor)} dup=${JSON.stringify(hasilDup)}`
);
/* Bersihkan preset uji */
for (const p of Pr.semuaPreset().filter(x => x.kustom && x.nama.startsWith('Senja Kalimantan'))) {
  Pr.hapusPresetKustom(p.id);
}

/* ── 6. Integrasi UI Lengkap Fase 4 Bagian 2 ── */
router.registerViews({ home: () => '<div>Beranda</div>' }, { home: 'Beranda' });
fotoModule.init();
router.go('foto');

/* Beranda: tombol Kamera + input capture="environment" */
const btnKamera = document.querySelector('[data-ft-aksi="kamera"]');
const inpKamera = document.getElementById('ft-kamera-input');
cek(
  'F4.8 UI Beranda: tombol Kamera & #ft-kamera-input[capture="environment"] tersedia',
  !!btnKamera && !!inpKamera && inpKamera.getAttribute('capture') === 'environment',
  `btn=${!!btnKamera} capture=${inpKamera?.getAttribute('capture')}`
);

/* Modal Batch Edit: checkbox Watermark tersimpan muncul otomatis */
document.querySelector('[data-ft-aksi="batch"]').click();
const cbWmBatch = document.querySelector('#ft-modal [data-ft-bt-wm]');
cek(
  'F4.7 UI Batch Edit: checkbox Sertakan Watermark tersimpan tampil otomatis ketika watermark default disimpan',
  !!cbWmBatch && cbWmBatch.checked === true,
  `cb=${!!cbWmBatch} checked=${cbWmBatch?.checked}`
);
document.querySelector('#ft-modal [data-ft-bt="tutup"]')?.click();

/* Buka foto ke Studio -> cek 14 tab, tab Efek, Pipet WB, Watermark di Lapisan, Impor/Ekspor Preset, & Modal Info EXIF */
const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
await layar.bukaBlobKeStudio(blob, { nama: 'uji-f4b.jpg' });

const tabs = [...document.querySelectorAll('[data-ft-tab]')].map(b => b.dataset.ftTab);
cek(
  'UI Integrasi 14 Tab: seluruh 14 tab (termasuk tab Efek baru) hadir',
  tabs.length === 14 && tabs.includes('efek'),
  `tabs(${tabs.length})=${tabs.join(',')}`
);

/* Tab Efek: aktifkan Fokus Radial + Light Leak Senja + Tanggal Film */
document.querySelector('[data-ft-tab="efek"]').click();
document.querySelector('[data-ft-efek-bokeh="radial"]').click();
document.querySelector('[data-ft-efek-sub="leak"]').click();
document.querySelector('[data-ft-efek-leak="senja"]').click();
document.querySelector('[data-ft-efek-sub="tanggal"]').click();
document.querySelector('[data-ft-efek-tgl="toggle"]').click();
const efSt = layar.keadaanStudio().resep.efek;
cek(
  'F4.5 UI Tab Efek: kontrol Bokeh Radial, Light Leak Senja, & Tanggal Film bekerja penuh',
  efSt.bokehJenis === 'radial' && efSt.leakJenis === 'senja' && efSt.tanggalAktif === true,
  JSON.stringify(efSt)
);

/* Tab Warna: tombol Pipet WB mengaktifkan mode pipet di viewport */
document.querySelector('[data-ft-tab="warna"]').click();
document.querySelector('[data-ft-aksi="pipet-wb"]').click();
cek(
  'F4.6 UI Pipet WB: tombol Pipet WB di tab Warna mengaktifkan .mode-pipet pada viewport',
  document.getElementById('ft-viewport').classList.contains('mode-pipet'),
  'kelas mode-pipet tidak aktif'
);

/* Tab Lapisan: kartu Watermark 1-Ketuk & tombol Pakai Default */
document.querySelector('[data-ft-tab="lapisan"]').click();
document.querySelector('[data-ft-wm-aksi="terapkan-default"]').click();
const wmSt = layar.keadaanStudio().resep.watermark;
cek(
  'F4.7 UI Watermark 1-Ketuk: tombol Pakai Default langsung menerapkan watermark tersimpan ke resep foto',
  wmSt.aktif === true && wmSt.teks === '© Hara Studio' && wmSt.posisi === 'pola',
  JSON.stringify(wmSt)
);

/* Tab Filter: tombol Ekspor & Impor Preset (.json) hadir */
document.querySelector('[data-ft-tab="preset"]').click();
cek(
  'F4.9 UI Tab Filter: tombol Ekspor & Impor Preset (.json) serta #ft-preset-import-input tersedia',
  !!document.querySelector('[data-ft-aksi="ekspor-preset"]') &&
  !!document.querySelector('[data-ft-aksi="impor-preset"]') &&
  !!document.getElementById('ft-preset-import-input'),
  'kontrol impor/ekspor preset tidak ditemukan'
);

/* Menu Opsi Lainnya -> Info Foto & EXIF modal */
document.querySelector('[data-ft-aksi="menu"]').click();
document.querySelector('[data-ft-aksi="info-foto"]').click();
const modalInfo = document.getElementById('ft-modal');
cek(
  'F4.8 UI Info Foto & EXIF: modal menampilkan resolusi, nama berkas, & lencana privasi bebas GPS',
  !!modalInfo && modalInfo.textContent.includes('uji-f4b.jpg') && !!modalInfo.querySelector('.ft-privasi-lencana'),
  'Modal Info Foto tidak lengkap'
);
modalInfo?.querySelector('[data-ft-info-tutup]')?.click();

/* ── 7. i18n Fase 4 Bagian 2 lengkap di EN & JA ── */
const kunciF4b = [
  'Bokeh / Tilt-Shift', 'Light Leak', 'Tanggal Film', 'Fokus Radial', 'Tilt-Shift Linear',
  'Pipet WB', 'White Balance dikalibrasi', 'Watermark 1-Ketuk', 'Pakai Default', 'Pola Miring',
  'Sertakan Watermark tersimpan', 'Kamera', 'Info Foto & EXIF', 'Privasi Ekspor Aman',
  'Ekspor preset kustom (.json)', 'Impor preset kustom (.json)',
];
const missEn = kunciF4b.filter(k => !(k in EN));
const missJa = kunciF4b.filter(k => !(k in JA));
cek(
  'i18n Fase 4 Bagian 2: seluruh string kunci tersedia di kamus EN & JA',
  missEn.length === 0 && missJa.length === 0,
  `EN=${missEn} JA=${missJa}`
);

S.simpanWatermarkTersimpan({ teks: '' });
layar.saatMeninggalkanFoto();
layar.tutupSesiStudio();

const lulus = hasil.filter(x => x.ok).length;
console.log(`\nUji Studio Foto Fase 4 Bagian 2: ${lulus}/${hasil.length} lulus`);
for (const h of hasil) console.log(`  ${h.ok ? '✓' : '✗'} ${h.nama}${h.detail && !h.ok ? ' — ' + h.detail : ''}`);
if (lulus !== hasil.length) process.exit(1);
