/* Uji Otomatis Studio Foto — Fase 4 Bagian 1 (F4.1–F4.4 Polesan Pro):
   - F4.1: Performa 60 FPS Interactive Draft Resolution (~640px saat drag Selektif/Retouch -> tajam penuh saat lepas)
   - F4.2: Kontrol Langsung di Kanvas (Selection Box Teks/Lapisan: Putar/Skala/Hapus + Lingkaran Pratinjau Kuas)
   - F4.3: Navigasi 13 Tab Bawah (Titik Indikator Aktif .ft-tab-dot & Gradasi Tepi Gulir .ft-tabs-wrap)
   - F4.4: Reset Per Tab (Reset cepat khusus tab aktif tanpa menghapus tab lain + Undo)
   Dijalankan: node tools/uji/studio-foto-f4.mjs */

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
dom.window.URL.createObjectURL = () => 'blob:mock-foto-f4';
dom.window.URL.revokeObjectURL = () => {};
globalThis.URL = dom.window.URL;
globalThis.requestAnimationFrame = fn => { fn(Date.now()); return 1; };
globalThis.cancelAnimationFrame = () => {};

const hasil = [];
function cek(nama, ok, detail = '') {
  hasil.push({ nama, ok: !!ok, detail });
  if (!ok) console.error('GAGAL:', nama, detail);
}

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
    clearRect() { sinkron(); buf.fill(0); },
    fillRect() { sinkron(); }, fill() { sinkron(); }, stroke() {}, strokeRect() {},
    fillText() {}, strokeText() {},
    measureText(str) { return { width: String(str || '').length * 10 }; },
    drawImage() { sinkron(); buf.fill(120); },
    getImageData(sx = 0, sy = 0, sw = w, sh = h) {
      sinkron();
      const cw = Math.max(1, Math.min(w, Math.floor(sw)));
      const ch = Math.max(1, Math.min(h, Math.floor(sh)));
      return { data: new Uint8ClampedArray(cw * ch * 4), width: cw, height: ch };
    },
    putImageData() { sinkron(); },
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
    this.naturalWidth = 1200;
    this.naturalHeight = 900;
    this.width = 1200;
    this.height = 900;
    this.complete = true;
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
const layar = await muat('docs/foto/layar.js');
const { fotoModule } = await muat('docs/foto/index.js');
const router = await muat('docs/core/router.js');
const { EN } = await muat('docs/core/bahasa-en.js');
const { JA } = await muat('docs/core/bahasa-ja.js');

/* ── 1. F4.1: Interactive Draft Resolution pada mesin render ── */
const sumberBesar = document.createElement('canvas');
sumberBesar.width = 1200;
sumberBesar.height = 900;
const rMask = L.resepAwal();
rMask.masker.push(L.buatMasker('linear', { exposure: 45 }));

const cDraft = document.createElement('canvas');
const infoDraft = M.renderKeKanvas(sumberBesar, rMask, cDraft, { draft: true });
const cPenuh = document.createElement('canvas');
const infoPenuh = M.renderKeKanvas(sumberBesar, rMask, cPenuh, { draft: false });
cek(
  'F4.1 Interactive Draft Resolution: mode draft menurunkan buffer <= 640px, mode penuh mengembalikan 1200×900',
  infoDraft.draft === true && infoDraft.w === 640 && infoDraft.h === 480 &&
  infoPenuh.draft === false && infoPenuh.w === 1200 && infoPenuh.h === 900,
  `draft=${JSON.stringify(infoDraft)} penuh=${JSON.stringify(infoPenuh)}`
);

/* ── 2. F4.2: Helper hitungKotakItem untuk Teks & Lapisan Overlay ── */
const kTeks = M.hitungKotakItem(sumberBesar, 'teks', L.buatLapisanTeks({ isi: 'Halo Hara', x: 0.4, y: 0.6, ukuran: 8, rotasi: 15 }));
const kLay = M.hitungKotakItem(sumberBesar, 'lapisan', L.buatLapisanOverlay({ x: 0.5, y: 0.5, skala: 0.5, rasio: 2, rotasi: -20 }));
cek(
  'F4.2 hitungKotakItem: menghitung bounding box ternormalisasi & rotasi akurat untuk Teks dan Lapisan',
  kTeks && Math.abs(kTeks.cx - 0.4) < 0.01 && kTeks.rotasi === 15 && kTeks.w > 0.06 &&
  kLay && Math.abs(kLay.w - (900 * 0.5 / 1200)) < 0.01 && Math.abs(kLay.h - (900 * 0.25 / 900)) < 0.01 && kLay.rotasi === -20,
  `teks=${JSON.stringify(kTeks)} lay=${JSON.stringify(kLay)}`
);

/* ── 3. F4.3 & F4.4: tabAktifBerisiEdit & resetBagianResep murni ── */
const rCampur = L.resepAwal();
rCampur.exposure = 35;
rCampur.saturation = 25;
rCampur.teks.push(L.buatLapisanTeks({ isi: 'Judul' }));
rCampur.masker.push(L.buatMasker('radial', { contrast: 30 }));
const petaAwal = L.tabAktifBerisiEdit(rCampur);
const rResetCahaya = L.resetBagianResep(rCampur, 'cahaya');
const petaSesudah = L.tabAktifBerisiEdit(rResetCahaya);
cek(
  'F4.3 & F4.4 Logika Murni: tabAktifBerisiEdit akurat & resetBagianResep hanya mereset tab terpilih tanpa sentuh tab lain',
  petaAwal.cahaya === true && petaAwal.warna === true && petaAwal.teks === true && petaAwal.masker === true && petaAwal.detail === false &&
  petaSesudah.cahaya === false && rResetCahaya.exposure === 0 &&
  petaSesudah.warna === true && rResetCahaya.saturation === 25 &&
  petaSesudah.teks === true && petaSesudah.masker === true,
  `awal=${JSON.stringify(petaAwal)} sesudah=${JSON.stringify(petaSesudah)}`
);

/* ── 4. Integrasi UI Lengkap Fase 4 Bagian 1 ── */
router.registerViews({ home: () => '<div>Beranda</div>' }, { home: 'Beranda' });
fotoModule.init();
router.go('foto');
const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
await layar.bukaBlobKeStudio(blob, { nama: 'uji-f4.jpg' });

/* 4a. Navigasi 13 tab: .ft-tabs-wrap, .ft-tab-dot, & tombol Reset Per Tab tersembunyi saat bersih */
const wrapTabs = document.getElementById('ft-tabs-wrap');
const dots = document.querySelectorAll('.ft-tab .ft-tab-dot');
const btnResetTab = document.getElementById('ft-reset-tab-btn');
cek(
  'F4.3 & F4.4 UI Awal: .ft-tabs-wrap & titik .ft-tab-dot terpasang di semua tab, tombol Reset Tab tersembunyi saat belum diubah',
  !!wrapTabs && dots.length >= 13 && !!btnResetTab && btnResetTab.hidden === true,
  `wrap=${!!wrapTabs} dots=${dots.length} resetHidden=${btnResetTab?.hidden}`
);

/* 4b. Ubah Cahaya + Warna -> titik indikator aktif di 2 tab -> klik Reset Cahaya hanya reset Cahaya + bisa Undo */
const slExp = document.querySelector('[data-ft-slider="exposure"]');
slExp.value = '40';
slExp.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
slExp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));

document.querySelector('[data-ft-tab="warna"]').click();
const slTemp = document.querySelector('[data-ft-slider="temperature"]');
slTemp.value = '30';
slTemp.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
slTemp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));

document.querySelector('[data-ft-tab="cahaya"]').click();
const tabCahayaBerubah = document.querySelector('.ft-tab[data-ft-tab="cahaya"]').classList.contains('berubah');
const tabWarnaBerubah = document.querySelector('.ft-tab[data-ft-tab="warna"]').classList.contains('berubah');
const resetTampil = document.getElementById('ft-reset-tab-btn').hidden === false;

document.getElementById('ft-reset-tab-btn').click();
const stPascaReset = layar.keadaanStudio();
const tabCahayaBersih = !document.querySelector('.ft-tab[data-ft-tab="cahaya"]').classList.contains('berubah');
const tabWarnaMasih = document.querySelector('.ft-tab[data-ft-tab="warna"]').classList.contains('berubah');

/* Uji Undo setelah Reset Per Tab */
document.querySelector('[data-ft-aksi="undo"]').click();
const stUndo = layar.keadaanStudio();
cek(
  'F4.3 & F4.4 UI Interaktif: indikator tab menyala, Reset Cahaya hanya reset Cahaya (Warna utuh), & Undo memulihkan',
  tabCahayaBerubah && tabWarnaBerubah && resetTampil &&
  stPascaReset.resep.exposure === 0 && stPascaReset.resep.temperature === 30 &&
  tabCahayaBersih && tabWarnaMasih &&
  stUndo.resep.exposure === 40,
  `pasca=${stPascaReset.resep.exposure}/${stPascaReset.resep.temperature} undo=${stUndo.resep.exposure}`
);

/* 4c. F4.1 UI Draft Mode di tab Selektif: input slider -> draft aktif, change -> render penuh tajam */
document.querySelector('[data-ft-tab="masker"]').click();
document.querySelector('[data-ft-msk-tambah="linear"]').click();
const slMsk = document.querySelector('[data-ft-msk-sl="exposure"]');
slMsk.value = '55';
slMsk.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const saatDragDraft = layar.keadaanStudio().lastRenderDraft;
slMsk.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
const pascaLepasDraft = layar.keadaanStudio().lastRenderDraft;
cek(
  'F4.1 UI Interactive Draft: slider masker memicu draft 60 FPS saat digeser dan kembali penuh saat dilepas',
  saatDragDraft === true && pascaLepasDraft === false,
  `drag=${saatDragDraft} lepas=${pascaLepasDraft}`
);

/* 4d. F4.2 UI Selection Box pada tab Teks + Hapus Cepat dari kanvas */
document.querySelector('[data-ft-tab="teks"]').click();
document.querySelector('[data-ft-teks-aksi="tambah"]').click();
const selBox = document.getElementById('ft-sel-box');
const tampilSel = selBox && selBox.hidden === false &&
  !!selBox.querySelector('[data-ft-sel-peg="putar"]') &&
  !!selBox.querySelector('[data-ft-sel-peg="skala"]') &&
  !!selBox.querySelector('[data-ft-sel-peg="hapus"]');
selBox.querySelector('[data-ft-sel-peg="hapus"]').click();
const teksTerhapus = layar.keadaanStudio().resep.teks.length === 0 &&
  document.getElementById('ft-sel-box').hidden === true;
cek(
  'F4.2 UI Selection Box: tampil di kanvas lengkap dengan pegangan Putar/Skala/Hapus & tombol Hapus bekerja',
  tampilSel && teksTerhapus,
  `tampilSel=${tampilSel} terhapus=${teksTerhapus}`
);

/* 4e. F4.2 UI Pratinjau Lingkaran Kuas di tab Retouch */
document.querySelector('[data-ft-tab="retouch"]').click();
const slRetUk = document.querySelector('[data-ft-rt-sl="ukuran"]');
slRetUk.value = '14';
slRetUk.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const kuasEl = document.getElementById('ft-kuas-preview');
cek(
  'F4.2 UI Pratinjau Kuas: lingkaran #ft-kuas-preview tampil proporsional saat mengatur ukuran kuas Retouch',
  !!kuasEl && kuasEl.hidden === false && parseFloat(kuasEl.style.width) > 2,
  `hidden=${kuasEl?.hidden} width=${kuasEl?.style?.width}`
);

/* ── 5. i18n Fase 4 Bagian 1 ── */
const kunciF4 = ['Putar item', 'Hapus item', 'Ubah ukuran item', 'direset'];
const missEn = kunciF4.filter(k => !(k in EN));
const missJa = kunciF4.filter(k => !(k in JA));
cek(
  'i18n Fase 4 Bagian 1: seluruh string baru lengkap di EN & JA',
  missEn.length === 0 && missJa.length === 0,
  `EN=${missEn} JA=${missJa}`
);

layar.saatMeninggalkanFoto();
layar.tutupSesiStudio();

const lulus = hasil.filter(x => x.ok).length;
console.log(`\nUji Studio Foto Fase 4 Bagian 1: ${lulus}/${hasil.length} lulus`);
for (const h of hasil) console.log(`  ${h.ok ? '✓' : '✗'} ${h.nama}${h.detail && !h.ok ? ' — ' + h.detail : ''}`);
if (lulus !== hasil.length) process.exit(1);
