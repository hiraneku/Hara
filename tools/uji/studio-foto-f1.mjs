/* Uji menyeluruh Studio Foto Fase 1 (F1.1–F1.7):
   - Model resep non-destruktif, geometri crop/rotasi/luruskan, & riwayat Undo/Redo
   - Color-science per piksel, penggabungan preset + intensitas, Histogram RGB, & Auto Cahaya
   - 19 Preset Editorial + Preset Kustom + Salin/Tempel Resep
   - Penyimpanan proyek terpisah (simpan.js)
   - UI Ruang Gelap Studio Foto di JSDOM (beranda, editor 5 tab, crop, filter, slider,
     split compare, histogram, zoom, dialog ekspor, integrasi 2-arah Catatan)
   - Kelengkapan i18n EN & JA untuk seluruh modul Studio Foto */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const logikaSrc = fs.readFileSync(path.join(ROOT, 'docs/foto/preset.js'), 'utf8');
const verMatch = logikaSrc.match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(`file://${path.join(ROOT, rel)}${V}`);

let lulus = 0;
function ok(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}
async function okAsync(nama, fn) {
  await fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

/* Siapkan JSDOM dari docs/index.html + mock Image/Canvas ringan */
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
globalThis.requestAnimationFrame = cb => { cb(Date.now()); return 1; };
globalThis.cancelAnimationFrame = () => {};
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });

/* Mock URL.createObjectURL & Image agar muatGambarDariBlob berjalan deterministik di JSDOM */
dom.window.URL.createObjectURL = () => 'blob:mock-foto';
dom.window.URL.revokeObjectURL = () => {};
globalThis.URL = dom.window.URL;

class MockImage {
  constructor() {
    this.naturalWidth = 1200;
    this.naturalHeight = 800;
    this.width = 1200;
    this.height = 800;
  }
  set src(v) {
    this._src = v;
    setTimeout(() => { if (typeof this.onload === 'function') this.onload(); }, 0);
  }
  get src() { return this._src; }
}
globalThis.Image = MockImage;
dom.window.Image = MockImage;

/* Mock ringan Canvas 2D context untuk JSDOM (tanpa paket native canvas) */
const protoCanvas = dom.window.HTMLCanvasElement.prototype;
protoCanvas.getContext = function getContext(tipe) {
  if (tipe !== '2d') return null;
  const selfC = this;
  return {
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    strokeStyle: '#fff',
    lineWidth: 1,
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    clearRect() {}, drawImage() {}, beginPath() {}, moveTo() {}, lineTo() {},
    closePath() {}, fill() {}, stroke() {},
    getImageData(x, y, w, h) {
      const data = new Uint8ClampedArray(Math.max(1, w * h) * 4);
      for (let i = 0; i < data.length; i += 4) {
        data[i] = 120; data[i + 1] = 140; data[i + 2] = 160; data[i + 3] = 255;
      }
      return { data, width: w, height: h };
    },
    putImageData() {},
  };
};
protoCanvas.toDataURL = () => 'data:image/jpeg;base64,AA==';
protoCanvas.toBlob = cb => cb(new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/jpeg' }));

const L = await muat('docs/foto/logika.js');
const PR = await muat('docs/foto/preset.js');
const S = await muat('docs/foto/simpan.js');
const M = await muat('docs/foto/mesin.js');
const layar = await muat('docs/foto/layar.js');
const fotoMod = await muat('docs/foto/index.js');
const router = await muat('docs/core/router.js');

router.registerViews({ home: () => '<div>Beranda</div>' }, { home: 'Beranda' });
fotoMod.fotoModule.init();

console.log('Uji Studio Foto Fase 1 (F1.1–F1.7):');

/* ── F1.1: Model Non-Destruktif, Geometri, & Riwayat ── */
ok('F1.1: normalisasiResep, geometri rotasi/straighten/crop, & riwayat Undo/Redo', () => {
  const r0 = L.resepAwal();
  assert.equal(L.adaPerubahanResep(r0), false);

  const rClamp = L.normalisasiResep({ exposure: 999, sharpen: -20, lurus: 80, rotasi: 270, crop: { x: 0.9, y: 0.9, w: 0.5, h: 0.5, rasio: '1:1' } });
  assert.equal(rClamp.exposure, 100);
  assert.equal(rClamp.sharpen, 0);
  assert.equal(rClamp.lurus, 45);
  assert.equal(rClamp.rotasi, 270);
  assert.ok(rClamp.crop.x + rClamp.crop.w <= 1.0001);
  assert.equal(L.adaPerubahanResep(rClamp), true);

  /* Auto-zoom straighten */
  assert.equal(L.skalaAutoLurus(1200, 800, 0), 1);
  assert.ok(L.skalaAutoLurus(1200, 800, 15) > 1.2, 'straighten 15° harus menaikkan skala otomatis agar bebas tepi kosong');

  /* Kotak crop rasio 1:1 pada foto 1200x800 (3:2) */
  const c11 = L.hitungKotakCropRasio(1200, 800, '1:1', 0);
  assert.ok(Math.abs((c11.w * 1200) - (c11.h * 800)) < 2, 'crop 1:1 harus menghasilkan persegi dalam piksel');

  /* Dimensi output setelah rotasi 90° + crop 50% + resize maks 400px */
  const dim = L.dimensiOutput(1200, 800, { rotasi: 90, crop: { x: 0, y: 0, w: 1, h: 0.5, rasio: 'bebas' } }, 400);
  assert.equal(dim.w, 400);
  assert.equal(dim.h, 300);

  /* Riwayat Undo/Redo 60 langkah + pemotongan cabang redo */
  const riw = L.buatRiwayat(r0, 10);
  assert.equal(riw.bisaUndo(), false);
  assert.equal(riw.dorong(r0), false, 'snapshot identik tidak boleh menggandakan riwayat');
  assert.equal(riw.dorong({ ...r0, exposure: 25 }), true);
  assert.equal(riw.dorong({ ...r0, exposure: 50 }), true);
  assert.equal(riw.bisaUndo(), true);
  assert.equal(riw.undo().exposure, 25);
  assert.equal(riw.bisaRedo(), true);
  assert.equal(riw.redo().exposure, 50);
  riw.undo();
  riw.dorong({ ...r0, contrast: 30 });
  assert.equal(riw.bisaRedo(), false, 'dorong edit baru setelah undo harus memotong cabang redo lama');
});

/* ── F1.2: Color-Science & Preset Blending ── */
ok('F1.2: color-science terapkanWarnaPiksel & penggabungan preset tertimbang intensitas', () => {
  const dasar = L.gabungParameterEfektif(L.resepAwal(), PR.PRESET_BAWAAN);
  const [r0, g0, b0] = L.terapkanWarnaPiksel(0.4, 0.5, 0.6, dasar);
  assert.ok(Math.abs(r0 - 0.4) < 1e-5 && Math.abs(g0 - 0.5) < 1e-5 && Math.abs(b0 - 0.6) < 1e-5);

  /* Exposure positif menerangkan */
  const pExp = L.gabungParameterEfektif({ exposure: 50 }, PR.PRESET_BAWAAN);
  const [re, ge, be] = L.terapkanWarnaPiksel(0.3, 0.3, 0.3, pExp);
  assert.ok(re > 0.45 && ge > 0.45 && be > 0.45);

  /* Saturation -100 menghasilkan abu-abu murni */
  const pBw = L.gabungParameterEfektif({ saturation: -100 }, PR.PRESET_BAWAAN);
  const [rb, gb, bb] = L.terapkanWarnaPiksel(0.8, 0.3, 0.2, pBw);
  assert.ok(Math.abs(rb - gb) < 1e-5 && Math.abs(gb - bb) < 1e-5);

  /* Vignette negatif menggelapkan sudut dibanding tengah */
  const pVig = L.gabungParameterEfektif({ vignette: -80 }, PR.PRESET_BAWAAN);
  const [rc] = L.terapkanWarnaPiksel(0.6, 0.6, 0.6, pVig, 0.5, 0.5);
  const [rs] = L.terapkanWarnaPiksel(0.6, 0.6, 0.6, pVig, 0.0, 0.0);
  assert.ok(rs < rc - 0.15);

  /* Fade mengangkat titik hitam 0 → >0 */
  const pFade = L.gabungParameterEfektif({ fade: 80 }, PR.PRESET_BAWAAN);
  const [rf] = L.terapkanWarnaPiksel(0, 0, 0, pFade);
  assert.ok(rf > 0.1);

  /* Penggabungan intensitas preset 50% */
  const p50 = L.gabungParameterEfektif({ presetId: 'bw-klasik', presetIntensitas: 50 }, PR.PRESET_BAWAAN);
  assert.equal(p50.saturation, -50);
});

/* ── F1.3: Histogram RGB & Auto Cahaya ── */
ok('F1.3: hitungHistogram & hitungAutoCahaya merespons foto gelap vs terlalu terang', () => {
  const gelap = new Uint8ClampedArray(400);
  for (let i = 0; i < 400; i += 4) { gelap[i] = 30; gelap[i + 1] = 35; gelap[i + 2] = 40; gelap[i + 3] = 255; }
  const hGelap = L.hitungHistogram(gelap, 64);
  assert.ok(hGelap.rataLuma < 0.2);
  const autoGelap = L.hitungAutoCahaya(hGelap);
  assert.ok(autoGelap.exposure > 15, 'foto gelap harus mendapat saran exposure positif');

  const terang = new Uint8ClampedArray(400);
  for (let i = 0; i < 400; i += 4) { terang[i] = 238; terang[i + 1] = 240; terang[i + 2] = 245; terang[i + 3] = 255; }
  const hTerang = L.hitungHistogram(terang, 64);
  const autoTerang = L.hitungAutoCahaya(hTerang);
  assert.ok(autoTerang.exposure < -15 && autoTerang.highlights < 0, 'foto terlalu terang harus diturunkan exposure & highlights');
});

/* ── F1.4: 19 Preset Editorial, Preset Kustom, & Salin/Tempel Resep ── */
ok('F1.4: 19 preset editorial, simpan/hapus preset kustom, & salin/tempel resep', () => {
  assert.ok(PR.PRESET_BAWAAN.length >= 19);
  assert.equal(PR.simpanPresetKustom('   ', L.resepAwal()).ok, false);

  const res = PR.simpanPresetKustom('Senja Uji', { ...L.resepAwal(), temperature: 25, contrast: 15, fade: 20 });
  assert.equal(res.ok, true);
  assert.equal(PR.semuaPreset().some(p => p.id === res.preset.id), true);
  assert.equal(PR.hapusPresetKustom(res.preset.id), true);
  assert.equal(PR.semuaPreset().some(p => p.id === res.preset.id), false);

  PR.salinResep({ ...L.resepAwal(), exposure: 22, presetId: 'teal-orange', presetIntensitas: 75 });
  assert.equal(PR.adaResepTersalin(), true);
  const salinan = PR.ambilResepTersalin();
  assert.equal(salinan.exposure, 22);
  assert.equal(salinan.presetId, 'teal-orange');
});

/* ── F1.5: Penyimpanan Proyek Terpisah (simpan.js) ── */
await okAsync('F1.5: buat, perbarui, daftar, & hapus proyek Studio Foto', async () => {
  const p = await S.buatProyek({
    nama: 'Pantai Sore.jpg',
    lebar: 1200,
    tinggi: 800,
    resep: { ...L.resepAwal(), temperature: 18 },
    thumb: 'data:image/jpeg;base64,AA==',
  });
  assert.equal(S.daftarProyek().some(x => x.id === p.id), true);
  S.perbaruiProyek(p.id, { resep: { ...L.resepAwal(), temperature: 32, contrast: 14 } });
  assert.equal(S.ambilProyek(p.id).resep.temperature, 32);
  assert.equal(await S.hapusProyek(p.id), true);
  assert.equal(S.ambilProyek(p.id), null);
});

/* ── F1.6: UI Studio Foto Lengkap, Interaksi 5 Tab, Dialog Ekspor, & Integrasi Catatan ── */
await okAsync('F1.6: UI Studio Foto lengkap (5 tab, crop, preset, undo/redo, split, histogram, ekspor, mode Catatan)', async () => {
  router.go('foto');
  assert.equal(document.getElementById('bnav').classList.contains('hide'), true, 'bnav harus tersembunyi di Studio Foto');
  assert.equal(document.getElementById('back').style.display, 'grid', 'tombol kembali harus tampil di Studio Foto');
  assert.ok(document.querySelector('.ft-hero'), 'beranda Studio Foto harus tampil saat belum ada foto');

  /* Buka foto ke Studio */
  const blobUji = new Blob([new Uint8Array([10, 20, 30])], { type: 'image/jpeg' });
  const dibuka = await layar.bukaBlobKeStudio(blobUji, { nama: 'gunung.jpg' });
  assert.equal(dibuka, true);
  assert.ok(document.getElementById('ft-kanvas'), 'kanvas utama harus ter-render');
  assert.ok(document.querySelectorAll('[data-ft-tab]').length >= 5, 'harus ada minimal 5 tab kategori alat');

  /* Geser slider Exposure di tab Cahaya -> komit -> Undo -> Redo */
  const slExp = document.querySelector('[data-ft-slider="exposure"]');
  assert.ok(slExp);
  slExp.value = '35';
  slExp.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  slExp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(layar.keadaanStudio().resep.exposure, 35);
  assert.equal(layar.keadaanStudio().bisaUndo, true);

  document.querySelector('[data-ft-aksi="undo"]').click();
  assert.equal(layar.keadaanStudio().resep.exposure, 0);
  document.querySelector('[data-ft-aksi="redo"]').click();
  assert.equal(layar.keadaanStudio().resep.exposure, 35);

  /* Tab Potong: overlay crop + rasio 1:1 + putar +90° + balik H */
  document.querySelector('[data-ft-tab="crop"]').click();
  assert.ok(document.getElementById('ft-crop-kotak'), 'overlay crop interaktif harus tampil di tab Potong');
  document.querySelector('[data-ft-rasio="1:1"]').click();
  assert.equal(layar.keadaanStudio().resep.crop.rasio, '1:1');
  document.querySelector('[data-ft-crop-aksi="rot-kanan"]').click();
  document.querySelector('[data-ft-crop-aksi="balik-h"]').click();
  assert.equal(layar.keadaanStudio().resep.rotasi, 90);
  assert.equal(layar.keadaanStudio().resep.balikH, true);

  /* Tab Filter: pilih preset Teal & Oranye + ubah intensitas */
  document.querySelector('[data-ft-tab="preset"]').click();
  document.querySelector('[data-ft-preset="teal-orange"]').click();
  assert.equal(layar.keadaanStudio().resep.presetId, 'teal-orange');
  const slInt = document.querySelector('[data-ft-slider="presetIntensitas"]');
  assert.ok(slInt, 'slider intensitas filter harus muncul saat preset aktif');
  slInt.value = '65';
  slInt.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  slInt.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(layar.keadaanStudio().resep.presetIntensitas, 65);

  /* Toggle Split Compare & Histogram RGB */
  document.querySelector('[data-ft-aksi="split"]').click();
  assert.equal(layar.keadaanStudio().modeSplit, true);
  assert.equal(document.getElementById('ft-split-garis').hidden, false);

  document.querySelector('[data-ft-aksi="histogram"]').click();
  assert.equal(layar.keadaanStudio().tampilHistogram, true);
  assert.ok(document.getElementById('ft-hist'), 'kanvas histogram RGB harus tampil');

  /* Dialog Ekspor: ubah format ke WebP & resolusi 800 px */
  document.querySelector('[data-ft-aksi="ekspor"]').click();
  const modal = document.getElementById('ft-modal');
  assert.ok(modal, 'dialog ekspor harus terbuka');
  modal.querySelector('[data-ft-fmt="image/webp"]').click();
  modal.querySelector('[data-ft-sisi="800"]').click();
  assert.match(modal.querySelector('[data-ft-dim]').textContent, /800/);
  modal.querySelector('[data-ft-modal="tutup"]').click();
  assert.equal(document.getElementById('ft-modal'), null);

  /* Mode 2-arah dari Catatan: tombol Terapkan ke Catatan tampil & memanggil callback */
  let blobDiterima = null;
  await fotoMod.bukaFotoDariCatatan({
    blob: blobUji,
    nama: 'lampiran.jpg',
    onTerapkan: async b => { blobDiterima = b; },
  });
  assert.equal(layar.keadaanStudio().modeCatatan, true);
  document.querySelector('[data-ft-aksi="ekspor"]').click();
  const btnTerapkan = document.querySelector('[data-ft-ekspor="catatan"]');
  assert.ok(btnTerapkan, 'mode Catatan wajib menampilkan tombol Terapkan ke Catatan');
  btnTerapkan.click();
  await new Promise(r => setTimeout(r, 30));
  assert.ok(blobDiterima instanceof Blob, 'callback onTerapkanCatatan wajib menerima Blob hasil render');

  /* Ekspor langsung via mesin.eksporGambar */
  const exp = await M.eksporGambar(new MockImage(), { ...L.resepAwal(), exposure: 10 }, { format: 'image/jpeg', kualitas: 0.9, maksSisi: 600 });
  assert.ok(exp.blob instanceof Blob);
  assert.equal(exp.lebar, 600);
  assert.equal(exp.tinggi, 400);

  layar.tutupSesiStudio();
});

/* ── F1.7: Kelengkapan i18n EN & JA ── */
await okAsync('F1.7: seluruh string Studio Foto lengkap & seimbang di EN dan JA', async () => {
  const enMod = await muat('docs/core/bahasa-en.js');
  const jaMod = await muat('docs/core/bahasa-ja.js');
  const en = Object.values(enMod)[0];
  const ja = Object.values(jaMod)[0];
  assert.equal(Object.keys(en).length, Object.keys(ja).length, 'jumlah kunci EN dan JA wajib sama persis');
  const files = fs.readdirSync(path.join(ROOT, 'docs/foto')).filter(f => f.endsWith('.js'));
  const kurang = [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(ROOT, 'docs/foto', f), 'utf8');
    for (const m of src.matchAll(/\btr\(\s*(['"])((?:\\.|(?!\1).)*)\1\s*\)/g)) {
      if (!(m[2] in en) || !(m[2] in ja)) kurang.push(m[2]);
    }
  }
  assert.deepEqual(kurang, [], `masih ada string Studio Foto tanpa terjemahan EN/JA: ${kurang.join(', ')}`);
});

console.log(`\nHasil: ${lulus}/${lulus} lulus.`);
process.exit(0);
