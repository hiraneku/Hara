/* Pengujian Studio Foto Fase 10 — Cinema Scopes, Automation & Print Pro (F10.1–F10.6):
   - F10.1: Vectorscope BT.709 (+ Skin-Tone Line) & False Color Exposure Meter
   - F10.2: Colorblindness Simulation & WCAG 2.1 Contrast Checker
   - F10.3: Macro / Action Recorder & Replay (localStorage)
   - F10.4: Contact Sheet / Proof Sheet Generator
   - F10.5: Panorama Stitcher (exposure match + cosine feather blend)
   - F10.6: AI Caption, Alt-Text & Palet Cerita (offline fallback)
   - Plus: integrasi layar.js & ROADMAP-STUDIO-FOTO.md */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

HTMLCanvasElement.prototype.getContext = function getContext() {
  const cv = this;
  return {
    canvas: cv,
    fillStyle: '#000',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    calls: [],
    clearRect() {},
    fillRect() { this.calls.push('fillRect'); },
    drawImage() { this.calls.push('drawImage'); },
    fillText(t) { this.calls.push('fillText:' + t); },
  };
};

const {
  hitungVectorscope, petakanFalseColorRgb,
  simulasiButaWarnaData, rasioKontrasWcag, evaluasiWcag,
  daftarMakro, simpanMakroDariResep, terapkanMakroKeResep, hapusMakro,
  renderContactSheetKeKanvas, jahitPanoramaRgba,
  bangunCaptionDanAltOffline,
} = await import('../../docs/foto/studio-pro-f10.js');
const { resepAwal } = await import('../../docs/foto/logika.js');

let lolos = 0;
function uji(nama, fn) {
  fn();
  console.log('PASS', nama);
  lolos++;
}

uji('F10.1 — Vectorscope BT.709 & False Color Exposure Meter', () => {
  const rgba = new Uint8ClampedArray(16 * 16 * 4);
  for (let i = 0; i < 16 * 16; i++) {
    const o = i * 4;
    rgba[o] = 220; rgba[o + 1] = 175; rgba[o + 2] = 140; rgba[o + 3] = 255;
  }
  const vs = hitungVectorscope(rgba, 48);
  assert.equal(vs.S, 48);
  assert.equal(vs.grid.length, 48 * 48);
  assert.ok(vs.maks >= 100);
  assert.ok(Math.abs(vs.skinAngleRad - (123 * Math.PI) / 180) < 1e-6);

  /* Crushed black ungu, middle grey hijau, clipped highlight merah */
  assert.deepEqual(petakanFalseColorRgb(0.01), [124, 58, 237]);
  assert.deepEqual(petakanFalseColorRgb(0.40), [34, 197, 94]);
  assert.deepEqual(petakanFalseColorRgb(0.99), [239, 68, 68]);
});

uji('F10.2 — Colorblindness Simulation & WCAG 2.1 Contrast Checker', () => {
  const src = new Uint8ClampedArray([255, 40, 40, 255, 40, 220, 80, 255]);
  assert.deepEqual(simulasiButaWarnaData(src, 'normal'), src);
  const prot = simulasiButaWarnaData(src, 'protanopia');
  const deut = simulasiButaWarnaData(src, 'deuteranopia');
  const trit = simulasiButaWarnaData(src, 'tritanopia');
  assert.notDeepEqual(prot, src);
  assert.notDeepEqual(deut, src);
  assert.notDeepEqual(trit, src);

  assert.equal(rasioKontrasWcag('#ffffff', '#000000'), 21);
  assert.equal(evaluasiWcag('#ffffff', '#000000').label, 'AAA');
  assert.equal(evaluasiWcag('#777777', '#7f7f7f').label, 'Gagal');
});

uji('F10.3 — Macro / Action Recorder & Replay (persistensi localStorage)', () => {
  localStorage.clear();
  const r = resepAwal();
  r.exposure = 35;
  r.temperature = 22;
  r.efek.ortonKuat = 40;
  const saved = simpanMakroDariResep('Editorial Hangat', r);
  assert.ok(saved.id && saved.langkah.includes('Cahaya') && saved.langkah.includes('Warna') && saved.langkah.includes('Efek Optik'));
  assert.equal(daftarMakro().length, 1);

  const target = resepAwal();
  const applied = terapkanMakroKeResep(target, saved);
  assert.equal(applied.exposure, 35);
  assert.equal(applied.temperature, 22);
  assert.equal(applied.efek.ortonKuat, 40);

  hapusMakro(saved.id);
  assert.equal(daftarMakro().length, 0);
});

uji('F10.4 — Contact Sheet / Proof Sheet Generator', () => {
  const cv = document.createElement('canvas');
  const items = [
    { img: { width: 100, height: 80 }, nama: 'senja.jpg', meta: 'ISO 100 · f/2.8' },
    { img: { width: 80, height: 100 }, nama: 'potret.jpg', meta: 'ISO 400 · f/1.8' },
    { img: { width: 120, height: 80 }, nama: 'pantai.jpg', meta: 'ISO 200 · f/5.6' },
  ];
  const dim = renderContactSheetKeKanvas(items, cv, { kolom: 2, tema: 'gelap', judul: 'ROLL 01' });
  assert.ok(dim.w > 400 && dim.h > 400);
  const ctx = cv.getContext('2d');
  assert.ok(ctx);
});

uji('F10.5 — Panorama Stitcher (exposure match + cosine feather blend)', () => {
  const w = 40, h = 24;
  const fA = new Uint8ClampedArray(w * h * 4);
  const fB = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    fA[o] = 160; fA[o + 1] = 120; fA[o + 2] = 90; fA[o + 3] = 255;
    /* Frame kanan lebih gelap sedikit — exposure matching harus menyamakannya */
    fB[o] = 120; fB[o + 1] = 90; fB[o + 2] = 68; fB[o + 3] = 255;
  }
  const pano = jahitPanoramaRgba([{ w, h, data: fA }, { w, h, data: fB }], { overlapPct: 20, samakanEksposur: true });
  assert.equal(pano.h, h);
  assert.equal(pano.w, w + w - Math.round(w * 0.20));
  /* Ujung kanan hasil jahitan harus terangkat mendekati kecerahan frame kiri */
  const endIdx = (10 * pano.w + (pano.w - 2)) * 4;
  assert.ok(pano.data[endIdx] > 140, `Expected exposure-matched R > 140, got ${pano.data[endIdx]}`);
});

uji('F10.6 — AI Caption, Alt-Text & Palet Cerita (offline fallback)', () => {
  const w = 24, h = 24;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      rgba[o] = y < 12 ? 245 : 30;
      rgba[o + 1] = y < 12 ? 140 : 60;
      rgba[o + 2] = y < 12 ? 55 : 120;
      rgba[o + 3] = 255;
    }
  }
  const out = bangunCaptionDanAltOffline(rgba, w, h, 'pantai-sore.jpg');
  assert.equal(out.sumber, 'offline');
  assert.ok(out.caption.includes('pantai-sore'));
  assert.ok(out.altText.includes('24×24'));
  assert.ok(Array.isArray(out.palet) && out.palet.length === 5);
});

uji('F10.7 — Integrasi layar.js (5-mode scope & Studio Pro Lab) & ROADMAP-STUDIO-FOTO.md', () => {
  const layar = fs.readFileSync('docs/foto/layar.js', 'utf8');
  assert.ok(layar.includes("'vectorscope'") && layar.includes("'falsecolor'"));
  assert.ok(layar.includes('data-ft-aksi="studio-pro-f10"'));
  assert.ok(layar.includes('bukaDialogStudioProF10'));

  const rm = fs.readFileSync('docs/foto/ROADMAP-STUDIO-FOTO.md', 'utf8');
  assert.ok(rm.includes('Fase 10 — Cinema Scopes, Automation & Print Pro *(Selesai)*'));
  assert.ok(rm.includes('**F10.1**') && rm.includes('**F10.6**'));
});

console.log(`\nStudio Foto Fase 10: ${lolos}/7 tes LULUS.`);
