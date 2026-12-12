/* Uji Otomatis Studio Foto — Fase 3 (F3.1–F3.4):
   - F3.1: Multi-Layer & 8 Blend Modes
   - F3.2: Selective Edit & Masking (Gradien Linear, Radial, Kuas Masker + Invert + Overlay)
   - F3.3: Retouch Lokal (Spot Healing + Clone Stamp)
   - F3.4: Batch Edit & Galeri Proyek Lanjutan (Cari, Duplikat, Ubah Nama, Ringkasan Resep)
   Dijalankan: node tools/uji/studio-foto-f3.mjs */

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
dom.window.URL.createObjectURL = () => 'blob:mock-foto-f3';
dom.window.URL.revokeObjectURL = () => {};
globalThis.URL = dom.window.URL;
globalThis.requestAnimationFrame = fn => { fn(Date.now()); return 1; };
globalThis.cancelAnimationFrame = () => {};

const hasil = [];
function cek(nama, ok, detail = '') {
  hasil.push({ nama, ok: !!ok, detail });
  if (!ok) console.error('GAGAL:', nama, detail);
}

/* Log operasi komposit & drawImage lintas kanvas */
let logBlendGlobal = [];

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
    fillRect() { sinkron(); },
    fill() { sinkron(); },
    stroke() {},
    strokeRect() {},
    fillText() {},
    strokeText() {},
    measureText(str) { return { width: String(str || '').length * 10 }; },
    drawImage(src) {
      sinkron();
      if (this.globalCompositeOperation && this.globalCompositeOperation !== 'source-over') {
        logBlendGlobal.push({ blend: this.globalCompositeOperation, alpha: this.globalAlpha });
      }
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
      } else if (src && src._solidRgb) {
        /* Overlay image dummy: simpan log blend dan jangan timpa total bila globalAlpha < 1 */
        logBlendGlobal.push({ blend: this.globalCompositeOperation, alpha: this.globalAlpha, overlay: true });
      } else {
        /* Foto uji seragam abu-abu (110,110,110) dengan 1 kotak noda merah mencolok di tengah (20..24, 20..24) */
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const noda = x >= 18 && x <= 22 && y >= 18 && y <= 22;
            buf[i]     = noda ? 245 : 110;
            buf[i + 1] = noda ? 30  : 110;
            buf[i + 2] = noda ? 30  : 110;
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
dom.window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,iVBORw0KGgo=';
dom.window.HTMLCanvasElement.prototype.toBlob = (cb, mime = 'image/jpeg') => cb(new Blob([new Uint8Array([1, 2, 3])], { type: mime }));

class MockImage {
  constructor() {
    this.naturalWidth = 400;
    this.naturalHeight = 300;
    this.width = 400;
    this.height = 300;
    this.complete = true;
    this._solidRgb = true;
  }
  set src(v) {
    this._src = v;
    queueMicrotask(() => this.onload && this.onload());
  }
  get src() { return this._src; }
}
globalThis.Image = MockImage;
dom.window.Image = MockImage;

const L = await muat('docs/foto/logika.js');
const M = await muat('docs/foto/mesin.js');
const S = await muat('docs/foto/simpan.js');
const layar = await muat('docs/foto/layar.js');
const { fotoModule } = await muat('docs/foto/index.js');
const router = await muat('docs/core/router.js');
const { EN } = await muat('docs/core/bahasa-en.js');
const { JA } = await muat('docs/core/bahasa-ja.js');

/* Siapkan sumber uji 40×40 (latar abu-abu 110, noda merah terang di 18..22, 18..22) */
const sumber = document.createElement('canvas');
sumber.width = 40; sumber.height = 40;
sumber.getContext('2d').drawImage(null);

/* ── 1. F3.1: Multi-Layer & 8 Blend Modes ── */
logBlendGlobal = [];
const rLay = L.resepAwal();
rLay.lapisan.push(
  L.buatLapisanOverlay({ nama: 'Watermark', dataUrl: 'data:image/png;base64,AA==', blend: 'screen', opasitas: 75 }),
  L.buatLapisanOverlay({ nama: 'Tersembunyi', dataUrl: 'data:image/png;base64,BB==', blend: 'multiply', tampil: false })
);
const cLay = document.createElement('canvas');
M.renderKeKanvas(sumber, rLay, cLay);
cek(
  'F3.1 Multi-Layer: 8 Blend Modes, normalisasi, & hanya layer tampil yang dirender dengan blend mode-nya',
  L.BLEND_MODES.length === 8 &&
  L.adaLapisanAktif(rLay.lapisan) &&
  L.adaPerubahanResep(rLay) &&
  logBlendGlobal.some(x => x.blend === 'screen' && Math.abs(x.alpha - 0.75) < 0.01) &&
  !logBlendGlobal.some(x => x.blend === 'multiply'),
  JSON.stringify(logBlendGlobal)
);

/* ── 2. F3.2: Selective Edit & Masking (Linear, Radial, Kuas + Invert + Overlay) ── */
const rLin = L.resepAwal();
rLin.masker.push(L.buatMasker('linear', { x1: 0.5, y1: 0.05, x2: 0.5, y2: 0.55, exposure: 80 }));
const cLin = document.createElement('canvas');
M.renderKeKanvas(sumber, rLin, cLin);
const pxAtas = cLin.getContext('2d').getImageData(5, 2, 1, 1).data;
const pxBawah = cLin.getContext('2d').getImageData(5, 36, 1, 1).data;
cek(
  'F3.2 Masker Gradien Linear: area atas diterangkan nyata, area bawah tetap 110',
  L.adaMaskerAktif(rLin.masker) && pxAtas[0] > 170 && Math.abs(pxBawah[0] - 110) <= 2,
  `atas=${pxAtas[0]} bawah=${pxBawah[0]}`
);

/* Balik Masker (Invert) */
rLin.masker[0].balik = true;
const cLinInv = document.createElement('canvas');
M.renderKeKanvas(sumber, rLin, cLinInv);
const pxAtasInv = cLinInv.getContext('2d').getImageData(5, 2, 1, 1).data;
const pxBawahInv = cLinInv.getContext('2d').getImageData(5, 36, 1, 1).data;
cek(
  'F3.2 Balik Masker (Invert): area bawah kini diterangkan, area atas tetap asli',
  pxBawahInv[0] > 170 && Math.abs(pxAtasInv[0] - 110) <= 2,
  `atasInv=${pxAtasInv[0]} bawahInv=${pxBawahInv[0]}`
);

/* Gradien Radial & Kuas Masker */
const rRad = L.resepAwal();
rRad.masker.push(L.buatMasker('radial', { cx: 0.15, cy: 0.15, rx: 0.2, ry: 0.2, exposure: 80 }));
const cRad = document.createElement('canvas');
M.renderKeKanvas(sumber, rRad, cRad);
const pxPusatRad = cRad.getContext('2d').getImageData(6, 6, 1, 1).data;
const pxLuarRad = cRad.getContext('2d').getImageData(35, 35, 1, 1).data;
cek(
  'F3.2 Masker Gradien Radial: hanya area di dalam elips radial yang berubah',
  pxPusatRad[0] > 170 && Math.abs(pxLuarRad[0] - 110) <= 2,
  `pusat=${pxPusatRad[0]} luar=${pxLuarRad[0]}`
);

const rKuas = L.resepAwal();
rKuas.masker.push(L.buatMasker('kuas', { titik: [[0.8, 0.8]], ukuran: 22, exposure: -70 }));
const cKuas = document.createElement('canvas');
M.renderKeKanvas(sumber, rKuas, cKuas);
const pxSapu = cKuas.getContext('2d').getImageData(32, 32, 1, 1).data;
const pxTakSapu = cKuas.getContext('2d').getImageData(4, 4, 1, 1).data;
cek(
  'F3.2 Kuas Masker: area sapuan digelapkan nyata, area luar sapuan utuh',
  pxSapu[0] < 75 && Math.abs(pxTakSapu[0] - 110) <= 2,
  `sapu=${pxSapu[0]} takSapu=${pxTakSapu[0]}`
);

/* ── 3. F3.3: Retouch Lokal (Spot Healing & Clone Stamp) ── */
const pxNodaAsli = sumber.getContext('2d').getImageData(20, 20, 1, 1).data;
const rHeal = L.resepAwal();
rHeal.retouch.push(L.buatGoresanRetouch({ jenis: 'heal', dx: 0.5, dy: 0.5, sx: 0.15, sy: 0.15, ukuran: 22, lembut: 50, opasitas: 100 }));
const cHeal = document.createElement('canvas');
M.renderKeKanvas(sumber, rHeal, cHeal);
const pxSetelahHeal = cHeal.getContext('2d').getImageData(20, 20, 1, 1).data;
cek(
  'F3.3 Spot Healing: noda merah di tengah (245,30,30) menyatu halus menjadi abu-abu latar (~110)',
  pxNodaAsli[0] === 245 && Math.abs(pxSetelahHeal[0] - 110) < 25 && Math.abs(pxSetelahHeal[1] - 110) < 25,
  `asli=${[...pxNodaAsli]} -> heal=${[...pxSetelahHeal]}`
);

const rClone = L.resepAwal();
/* Kloning area merah (0.5, 0.5) ke sudut kiri atas (0.15, 0.15) */
rClone.retouch.push(L.buatGoresanRetouch({ jenis: 'clone', sx: 0.5, sy: 0.5, dx: 0.15, dy: 0.15, ukuran: 16, lembut: 20, opasitas: 100 }));
const cClone = document.createElement('canvas');
M.renderKeKanvas(sumber, rClone, cClone);
const pxClone = cClone.getContext('2d').getImageData(6, 6, 1, 1).data;
cek(
  'F3.3 Clone Stamp: menyalin tekstur/warna dari titik sumber (0.5,0.5) ke tujuan (0.15,0.15)',
  pxClone[0] > 200 && pxClone[1] < 60,
  `clone=${[...pxClone]}`
);

/* ── 4. F3.4: Penyimpanan Proyek Lanjutan (Duplikat, Ubah Nama, & Ringkas Resep) ── */
const pAsal = await S.buatProyek({
  nama: 'Senja Balikpapan.jpg',
  lebar: 1200,
  tinggi: 800,
  resep: rLay,
  thumb: 'data:image/jpeg;base64,AA==',
});
const pDup = await S.duplikatProyek(pAsal.id, '(Salinan)');
const pRenamed = S.ubahNamaProyek(pDup.id, 'Senja Versi 2');
const ringkas = L.ringkasResep({ ...rLay, masker: rLin.masker, retouch: rHeal.retouch });
cek(
  'F3.4 Penyimpanan & Ringkasan Proyek: duplikat, ubah nama, dan ringkasResep berjalan akurat',
  !!pDup && pDup.id !== pAsal.id &&
  pRenamed?.nama === 'Senja Versi 2' &&
  ringkas.lapisan === 2 && ringkas.masker === 1 && ringkas.retouch === 1,
  `dup=${pDup?.nama} renamed=${pRenamed?.nama} ringkas=${JSON.stringify(ringkas)}`
);

/* ── 5. Integrasi UI Lengkap Fase 3 (Beranda + 13 Tab + Panel + Batch Modal) ── */
router.registerViews({ home: () => '<div>Beranda</div>' }, { home: 'Beranda' });
fotoModule.init();
router.go('foto');

/* Uji pencarian proyek di Beranda */
const inputCari = document.querySelector('[data-ft-cari-proyek]');
inputCari.value = 'Versi 2';
inputCari.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const kartuTersaring = document.querySelectorAll('.ft-proyek-kartu');
cek(
  'F3.4 UI Galeri Proyek: pencarian menyaring kartu proyek secara real-time & menampilkan tombol Duplikat/Ubah Nama',
  kartuTersaring.length === 1 &&
  !!kartuTersaring[0].querySelector('[data-ft-dup-proyek]') &&
  !!kartuTersaring[0].querySelector('[data-ft-nama-proyek]'),
  `kartu=${kartuTersaring.length}`
);

/* Reset pencarian & uji buka modal Batch Edit dari Beranda */
const inputCari2 = document.querySelector('[data-ft-cari-proyek]');
inputCari2.value = '';
inputCari2.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
document.querySelector('[data-ft-aksi="batch"]').click();
const modalBatch = document.querySelector('#ft-modal');
cek(
  'F3.4 UI Batch Edit: dialog Batch Edit terbuka dengan opsi preset, format, resolusi, & tombol proses',
  !!modalBatch && !!modalBatch.querySelector('[data-ft-bt="unduh"]') && !!modalBatch.querySelector('[data-ft-bt="proyek"]'),
  'Modal Batch Edit tidak lengkap'
);
modalBatch?.querySelector('[data-ft-bt="tutup"]')?.click();

/* Buka foto ke studio dan uji seluruh 13 tab & panel Fase 3 */
const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
await layar.bukaBlobKeStudio(blob, { nama: 'uji-f3.jpg' });
const tabs = [...document.querySelectorAll('[data-ft-tab]')].map(b => b.dataset.ftTab);
cek(
  'UI Integrasi Fase 3: seluruh tab alat Fase 1–3 hadir (termasuk Selektif, Retouch, Lapisan)',
  tabs.length >= 13 && ['masker', 'retouch', 'lapisan'].every(t => tabs.includes(t)),
  `tabs(${tabs.length})=${tabs.join(',')}`
);

/* Tab Selektif: tambah Gradien Linear, balik masker, ubah exposure lokal */
document.querySelector('[data-ft-tab="masker"]').click();
document.querySelector('[data-ft-msk-tambah="linear"]').click();
document.querySelector('[data-ft-msk-aksi="balik"]').click();
const mskState = layar.keadaanStudio().resep.masker;
cek(
  'UI Integrasi F3.2: tambah Gradien Linear & Balik Masker bekerja langsung di panel Selektif',
  mskState.length === 1 && mskState[0].jenis === 'linear' && mskState[0].balik === true,
  JSON.stringify(mskState)
);

/* Tab Retouch: beralih ke Clone Stamp -> penanda #ft-clone-target tampil */
document.querySelector('[data-ft-tab="retouch"]').click();
document.querySelector('[data-ft-rt-mode="clone"]').click();
const cloneTarget = document.getElementById('ft-clone-target');
cek(
  'UI Integrasi F3.3: tab Retouch & mode Clone Stamp menampilkan penanda titik sumber #ft-clone-target',
  !!cloneTarget && cloneTarget.hidden === false,
  `hidden=${cloneTarget?.hidden}`
);

/* Tab Lapisan: buka tab & verifikasi tombol Tambah Gambar Overlay hadir */
document.querySelector('[data-ft-tab="lapisan"]').click();
const btnOverlay = document.querySelector('[data-ft-lay-aksi="tambah"]');
cek(
  'UI Integrasi F3.1: tab Lapisan menyediakan tombol Tambah Gambar Overlay & input #ft-overlay-input',
  !!btnOverlay && !!document.getElementById('ft-overlay-input'),
  'Kontrol lapisan tidak ditemukan'
);

/* ── 6. i18n Fase 3 lengkap di EN & JA ── */
const kunciF3 = [
  'Selektif', 'Retouch', 'Lapisan', 'Tambah Gambar Overlay', 'Gradien Linear', 'Gradien Radial',
  'Kuas Masker', 'Overlay Merah', 'Balik Masker', 'Spot Heal', 'Clone Stamp', 'Pilih Titik Sumber',
  'Batch Edit', 'Simpan ke Proyek', 'Proses & Unduh', 'Cari proyek…', 'Duplikat proyek', 'Ubah nama proyek',
];
const missEn = kunciF3.filter(k => !(k in EN));
const missJa = kunciF3.filter(k => !(k in JA));
cek(
  'i18n Fase 3: seluruh string kunci tersedia di kamus EN & JA',
  missEn.length === 0 && missJa.length === 0,
  `EN=${missEn} JA=${missJa}`
);

await S.hapusProyek(pAsal.id);
await S.hapusProyek(pDup.id);
layar.tutupSesiStudio();

const lulus = hasil.filter(x => x.ok).length;
console.log(`\nUji Studio Foto Fase 3: ${lulus}/${hasil.length} lulus`);
for (const h of hasil) console.log(`  ${h.ok ? '✓' : '✗'} ${h.nama}${h.detail && !h.ok ? ' — ' + h.detail : ''}`);
if (lulus !== hasil.length) process.exit(1);
