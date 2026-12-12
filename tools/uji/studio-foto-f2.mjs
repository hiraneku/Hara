/* Uji Otomatis Studio Foto — Fase 2 (F2.1–F2.6) + Perbaikan 2 Bug Mobile (Kanvas Hitam & Dock Bawah).
   Dijalankan: node tools/uji/studio-foto-f2.mjs */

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
dom.window.URL.createObjectURL = () => 'blob:mock-foto-f2';
dom.window.URL.revokeObjectURL = () => {};
globalThis.URL = dom.window.URL;

const hasil = [];
function cek(nama, ok, detail = '') {
  hasil.push({ nama, ok: !!ok, detail });
  if (!ok) console.error('GAGAL:', nama, detail);
}

/* Log global lintas kanvas offscreen untuk memverifikasi teks, stroke, & sensor tergambar */
let logTeksGlobal = [];
let logStrokeGlobal = 0;

/* Mock Canvas 2D dengan buffer piksel nyata agar shader 2D, HSL, Curve, Grading,
   Sensor Mosaic/Blur, Teks, Bingkai, & Kolase teruji secara deterministik di Node. */
function buatKonteksMock(canvas) {
  let w = canvas.width || 16;
  let h = canvas.height || 16;
  let buf = new Uint8ClampedArray(Math.max(1, w * h * 4));

  const sinkron = () => {
    const nw = Math.max(1, canvas.width || 1);
    const nh = Math.max(1, canvas.height || 1);
    if (nw !== w || nh !== h) {
      w = nw; h = nh;
      buf = new Uint8ClampedArray(w * h * 4);
    }
  };

  return {
    get _teks() { return operasiTeks; },
    get _stroke() { return operasiStroke; },
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    filter: 'none',
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetY: 0,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    transform() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    clip() {},
    clearRect() { sinkron(); buf.fill(0); },
    fillRect(x, y, rw, rh) {
      sinkron();
      /* Isi piksel solid sederhana untuk memverifikasi bingkai/kolase */
      const c = String(this.fillStyle || '#ffffff');
      const r = c.startsWith('#') && c.length >= 7 ? parseInt(c.slice(1, 3), 16) : 200;
      const g = c.startsWith('#') && c.length >= 7 ? parseInt(c.slice(3, 5), 16) : 120;
      const b = c.startsWith('#') && c.length >= 7 ? parseInt(c.slice(5, 7), 16) : 80;
      const x0 = Math.max(0, Math.floor(x || 0));
      const y0 = Math.max(0, Math.floor(y || 0));
      const x1 = Math.min(w, Math.ceil((x || 0) + (rw || w)));
      const y1 = Math.min(h, Math.ceil((y || 0) + (rh || h)));
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          const i = (py * w + px) * 4;
          buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
        }
      }
    },
    fill() { sinkron(); },
    stroke() { logStrokeGlobal++; },
    strokeRect() { logStrokeGlobal++; },
    fillText(str) { logTeksGlobal.push(String(str)); },
    strokeText() { logStrokeGlobal++; },
    measureText(str) { return { width: String(str || '').length * 10 }; },
    drawImage(src) {
      sinkron();
      /* Salin warna sumber jika sumber punya buffer, atau isi gradien warna-warni (termasuk merah murni) */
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
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            buf[i] = x < w / 2 ? 220 : 60;      /* Kiri merah terang, kanan biru/hijau */
            buf[i + 1] = y < h / 2 ? 50 : 180;
            buf[i + 2] = x < w / 2 ? 40 : 210;
            buf[i + 3] = 255;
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
          buf[di] = imgData.data[si];
          buf[di + 1] = imgData.data[si + 1];
          buf[di + 2] = imgData.data[si + 2];
          buf[di + 3] = imgData.data[si + 3];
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
dom.window.HTMLCanvasElement.prototype.toDataURL = function () {
  return 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
};
dom.window.HTMLCanvasElement.prototype.toBlob = function (cb, mime = 'image/jpeg') {
  cb(new Blob([new Uint8Array([1, 2, 3, 4])], { type: mime }));
};
globalThis.requestAnimationFrame = fn => { fn(Date.now()); return 1; };
globalThis.cancelAnimationFrame = () => {};
class MockImage {
  constructor() { this.naturalWidth = 600; this.naturalHeight = 400; this.width = 600; this.height = 400; }
  set src(v) { this._src = v; queueMicrotask(() => this.onload && this.onload()); }
  get src() { return this._src; }
}
globalThis.Image = MockImage;
dom.window.Image = MockImage;

const logika = await muat('docs/foto/logika.js');
const mesin = await muat('docs/foto/mesin.js');
const layar = await muat('docs/foto/layar.js');
const router = await muat('docs/core/router.js');
const { EN } = await muat('docs/core/bahasa-en.js');
const { JA } = await muat('docs/core/bahasa-ja.js');

/* 1. Perbaikan Bug #1 & #2 (CSS & GLSL Anti-NaN) */
const css = fs.readFileSync('docs/styles/foto.css', 'utf8');
const mesinSrc = fs.readFileSync('docs/foto/mesin.js', 'utf8');
cek(
  'Bugfix #1: CSS [hidden] memaksa display:none !important & GLSL pakai amanPow()',
  css.includes('.ft-root [hidden]') &&
  css.includes('display: none !important') &&
  css.includes('.ft-kanvas-asli') &&
  css.includes('background: transparent') &&
  mesinSrc.includes('float amanPow(') &&
  !mesinSrc.includes('pow(v,') && !mesinSrc.includes('pow(u_'),
  'Aturan anti-kanvas-hitam tidak lengkap'
);

cek(
  'Bugfix #2: .ft-studio kurangi env(safe-area-inset-top) & .ft-dok tambah ruang bawah',
  css.includes('calc(100dvh - 56px - env(safe-area-inset-top, 0px))') &&
  css.includes('padding-bottom: max(14px, calc(env(safe-area-inset-bottom, 0px) + 8px))') &&
  css.includes('flex: 1 1 0'),
  'Perbaikan tinggi & safe-area Android tidak ditemukan'
);

/* 2. F2.1: Tone Curve (Fritsch-Carlson Monotone Cubic Hermite) */
const lutLin = logika.bangunLutKurva([[0, 0], [1, 1]]);
const lutMatte = logika.bangunLutKurva([[0, 0.12], [0.5, 0.5], [1, 0.94]]);
const lutS = logika.bangunLutKurva([[0, 0], [0.25, 0.18], [0.75, 0.84], [1, 1]]);
cek(
  'F2.1 Tone Curve: LUT linear identitas, Matte mengangkat hitam, S-Curve meningkatkan kontras',
  lutLin[0] === 0 && lutLin[128] === 128 && lutLin[255] === 255 &&
  lutMatte[0] >= 28 && lutMatte[255] <= 242 &&
  lutS[64] < 64 && lutS[192] > 192,
  `lin=${lutLin[128]} matte0=${lutMatte[0]} s64=${lutS[64]} s192=${lutS[192]}`
);

const lutRgba = logika.bangunLutGabunganKurva({ rgb: [[0, 0], [1, 1]], r: [[0, 0.2], [1, 1]], g: [[0, 0], [1, 1]], b: [[0, 0], [1, 1]] });
cek(
  'F2.1 Tone Curve: LUT gabungan 256×4 saluran R/G/B/A independen',
  lutRgba.length === 1024 && lutRgba[0] >= 48 && lutRgba[1] === 0 && lutRgba[2] === 0 && lutRgba[3] === 255,
  `rgba0=${[lutRgba[0], lutRgba[1], lutRgba[2], lutRgba[3]]}`
);

/* 3. F2.2 & F2.3: HSL 8-Saluran & Color Grading mengubah piksel kanvas nyata */
const sumberUji = document.createElement('canvas');
sumberUji.width = 40; sumberUji.height = 40;
sumberUji.getContext('2d').drawImage(null); /* Kiri merah (220,50,40), kanan (60,180,210) */

const cAsli = document.createElement('canvas');
mesin.renderKeKanvas(sumberUji, logika.resepAwal(), cAsli);
const pxAsli = cAsli.getContext('2d').getImageData(4, 4, 1, 1).data;

const rHsl = logika.resepAwal();
rHsl.hsl.merah.s = -100; /* Desaturasi khusus saluran Merah */
const cHsl = document.createElement('canvas');
mesin.renderKeKanvas(sumberUji, rHsl, cHsl);
const pxHslMerah = cHsl.getContext('2d').getImageData(4, 4, 1, 1).data;
const pxHslBiru = cHsl.getContext('2d').getImageData(35, 35, 1, 1).data;
const pxAsliBiru = cAsli.getContext('2d').getImageData(35, 35, 1, 1).data;
cek(
  'F2.2 HSL 8-Saluran: desaturasi Merah hanya memengaruhi piksel merah, bukan biru/aqua',
  logika.adaHslAktif(rHsl.hsl) &&
  Math.abs(pxHslMerah[0] - pxHslMerah[1]) < Math.abs(pxAsli[0] - pxAsli[1]) - 60 &&
  Math.abs(pxHslBiru[2] - pxAsliBiru[2]) <= 4,
  `merah=${[...pxAsli]}->${[...pxHslMerah]} biru=${[...pxAsliBiru]}->${[...pxHslBiru]}`
);

const rGrade = logika.resepAwal();
rGrade.grading.bayangan = { h: 220, s: 80 };
rGrade.grading.sorot = { h: 40, s: 80 };
const cGrade = document.createElement('canvas');
mesin.renderKeKanvas(sumberUji, rGrade, cGrade);
const pxGrade = cGrade.getContext('2d').getImageData(4, 4, 1, 1).data;
cek(
  'F2.3 Color Grading 3-Zona: mengubah warna piksel secara nyata & terdeteksi adaPerubahanResep',
  logika.adaGradingAktif(rGrade.grading) &&
  logika.adaPerubahanResep(rGrade) &&
  (pxGrade[0] !== pxAsli[0] || pxGrade[1] !== pxAsli[1] || pxGrade[2] !== pxAsli[2]),
  `asli=${[...pxAsli]} grade=${[...pxGrade]}`
);

/* 4. F2.4 & F2.5: Teks & Coretan / Sensor Privasi */
logTeksGlobal = [];
logStrokeGlobal = 0;
const rKreatif = logika.resepAwal();
rKreatif.teks.push(logika.buatLapisanTeks({ isi: 'Halo Hara', latar: '#0f1115', outline: 4, rotasi: 15 }));
rKreatif.goresan.push(
  { id: 'g1', jenis: 'kuas', mode: 'kuas', warna: '#ef4444', tebal: 10, opasitas: 100, kuat: 60, titik: [[0.1, 0.1], [0.5, 0.5]] },
  { id: 'g2', jenis: 'panah', mode: 'kotak', warna: '#22c55e', tebal: 8, opasitas: 100, kuat: 60, x1: 0.2, y1: 0.2, x2: 0.8, y2: 0.8 },
  { id: 'g3', jenis: 'sensor-mosaic', mode: 'kotak', tebal: 12, opasitas: 100, kuat: 80, x1: 0.1, y1: 0.1, x2: 0.9, y2: 0.9 },
  { id: 'g4', jenis: 'sensor-blur', mode: 'kuas', tebal: 18, opasitas: 100, kuat: 70, titik: [[0.2, 0.5], [0.8, 0.5]] }
);
const cKreatif = document.createElement('canvas');
mesin.renderKeKanvas(sumberUji, rKreatif, cKreatif);
cek(
  'F2.4 & F2.5 Teks + Coretan + Sensor Mosaic/Blur dirender di pipeline kanvas',
  logTeksGlobal.includes('Halo Hara') && logStrokeGlobal >= 3,
  `teks=${JSON.stringify(logTeksGlobal)} stroke=${logStrokeGlobal}`
);

/* 5. F2.6: Bingkai Estetik (Polaroid + Feed 4:5) & Kolase Multi-Foto (2–6 Foto) */
logTeksGlobal = [];
const rBingkai = logika.resepAwal();
rBingkai.bingkai = { jenis: 'polaroid', warna: '#ffffff', tebal: 35, sudut: 10, latarBuram: false, teksBawah: 'Kenangan 2026' };
const cBingkai = document.createElement('canvas');
mesin.renderKeKanvas(sumberUji, rBingkai, cBingkai);
cek(
  'F2.6 Bingkai Polaroid: memperbesar dimensi kanvas & menulis caption Polaroid tanpa memotong foto',
  cBingkai.width > sumberUji.width &&
  cBingkai.height > cBingkai.width &&
  logTeksGlobal.includes('Kenangan 2026'),
  `dim=${cBingkai.width}x${cBingkai.height} teks=${JSON.stringify(logTeksGlobal)}`
);

const rFeed = logika.resepAwal();
rFeed.bingkai = { jenis: 'rasio-4:5', warna: '#0f1115', tebal: 20, sudut: 0, latarBuram: true, teksBawah: '' };
const cFeed = document.createElement('canvas');
mesin.renderKeKanvas(sumberUji, rFeed, cFeed);
cek(
  'F2.6 Bingkai Feed 4:5 (latar buram): menghasilkan rasio 4:5 tepat tanpa memotong foto',
  Math.abs((cFeed.width / cFeed.height) - 0.8) < 0.03,
  `dim=${cFeed.width}x${cFeed.height}`
);

const jumlahLayoutSemua = [2, 3, 4, 5, 6].every(n => {
  const daftar = logika.daftarTataLetakKolase(n);
  return daftar.length >= 2 && daftar.every(l => l.sel.length === n);
});
const cKolase = document.createElement('canvas');
const layout4 = logika.daftarTataLetakKolase(4)[0];
mesin.renderKolaseKeKanvas([sumberUji, sumberUji, sumberUji, sumberUji], layout4.sel, cKolase, {
  lebar: 400, tinggi: 400, celah: 10, sudut: 12, latar: '#ffffff',
});
cek(
  'F2.6 Kolase Multi-Foto: tata letak 2–6 foto lengkap & renderKolaseKeKanvas menghasilkan output 400×400',
  jumlahLayoutSemua && cKolase.width === 400 && cKolase.height === 400,
  `dim=${cKolase.width}x${cKolase.height}`
);

/* 6. Uji Integrasi UI DOM: 10 Tab Alat, Kanvas Tidak Tertutup, Panel Pro & Dialog Kolase */
const { fotoModule } = await muat('docs/foto/index.js');
router.registerViews({ home: () => '<div>Beranda</div>' }, { home: 'Beranda' });
fotoModule.init();
router.go('foto');

const blobUji = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
const okBuka = await layar.bukaBlobKeStudio(blobUji, { nama: 'uji-f2.jpg' });
const tabs = [...document.querySelectorAll('[data-ft-tab]')].map(b => b.dataset.ftTab);
const kAsli = document.getElementById('ft-kanvas-asli');
cek(
  'UI Integrasi: seluruh tab alat (minimal 10) hadir & #ft-kanvas-asli tersembunyi (tidak menghitamkan kanvas utama)',
  okBuka &&
  tabs.length >= 10 &&
  ['hsl', 'kurva', 'teks', 'coret', 'bingkai'].every(t => tabs.includes(t)) &&
  kAsli && kAsli.hidden === true && kAsli.style.display === 'none',
  `tabs=${tabs.join(',')} hidden=${kAsli?.hidden} display=${kAsli?.style?.display}`
);

/* Berpindah ke setiap tab Fase 2 dan menguji aksinya */
document.querySelector('[data-ft-tab="hsl"]').click();
const bolaHsl = document.querySelectorAll('[data-ft-hsl-sal]');
document.querySelector('[data-ft-hsl-mode="grading"]').click();
const zonaGrad = document.querySelectorAll('[data-ft-grading-zona]');

document.querySelector('[data-ft-tab="kurva"]').click();
const kurvaSvg = document.getElementById('ft-kurva-svg');
document.querySelector('[data-ft-kurva-preset="s-halus"]').click();

document.querySelector('[data-ft-tab="teks"]').click();
document.querySelector('[data-ft-teks-aksi="tambah"]').click();
const jmlTeks1 = layar.keadaanStudio().resep.teks.length;
document.querySelector('[data-ft-teks-aksi="duplikat"]').click();
const jmlTeks2 = layar.keadaanStudio().resep.teks.length;

document.querySelector('[data-ft-tab="coret"]').click();
const alatCoret = document.querySelectorAll('[data-ft-coret-alat]');

document.querySelector('[data-ft-tab="bingkai"]').click();
document.querySelector('[data-ft-bingkai-jenis="polaroid"]').click();
const jenisBingkai = layar.keadaanStudio().resep.bingkai.jenis;

cek(
  'UI Integrasi Fase 2: panel HSL (8 bola), Grading (3 zona), Kurva SVG, Teks (+duplikat), Coret (>=6 alat), & Bingkai bekerja',
  bolaHsl.length === 8 &&
  zonaGrad.length === 3 &&
  !!kurvaSvg &&
  layar.keadaanStudio().resep.kurva.rgb.length === 4 &&
  jmlTeks1 === 1 && jmlTeks2 === 2 &&
  alatCoret.length >= 6 &&
  jenisBingkai === 'polaroid',
  `hsl=${bolaHsl.length} grad=${zonaGrad.length} teks=${jmlTeks1}->${jmlTeks2} coret=${alatCoret.length} bingkai=${jenisBingkai}`
);

/* Uji buka modal Kolase dari menu */
document.querySelector('[data-ft-aksi="menu"]').click();
document.querySelector('[data-ft-aksi="kolase"]').click();
const modalKolase = document.querySelector('.ft-modal-kolase');
cek(
  'UI Integrasi F2.6: dialog Buat Kolase terbuka dari studio & menyediakan pratinjau kanvas',
  !!modalKolase && !!document.getElementById('ft-kolase-prev'),
  'Modal kolase tidak tampil'
);
modalKolase?.querySelector('[data-ft-kol="tutup"]')?.click();

/* 7. Uji i18n EN & JA untuk seluruh kunci utama Fase 2 */
const kunciF2 = [
  'HSL', 'Kurva', 'Bingkai', 'HSL Mixer', 'Color Grading', 'Rona', 'Luminansi', 'Keseimbangan',
  'Tambah Teks', 'Teks Baru', 'Area Kotak', 'Sapuan Kuas', 'Kekuatan sensor',
  'Polaroid', 'Latar buram', 'Buat Kolase', 'Edit di Studio', 'Kolase tersimpan',
];
const kurangEn = kunciF2.filter(k => !(k in EN));
const kurangJa = kunciF2.filter(k => !(k in JA));
cek(
  'i18n Fase 2: semua string kunci tersedia di kamus EN & JA',
  kurangEn.length === 0 && kurangJa.length === 0,
  `kurang EN=${kurangEn} JA=${kurangJa}`
);

layar.tutupSesiStudio();

const lulus = hasil.filter(x => x.ok).length;
console.log(`\nUji Studio Foto Fase 2: ${lulus}/${hasil.length} lulus`);
for (const h of hasil) console.log(`  ${h.ok ? '✓' : '✗'} ${h.nama}${h.detail && !h.ok ? ' — ' + h.detail : ''}`);
if (lulus !== hasil.length) process.exit(1);
