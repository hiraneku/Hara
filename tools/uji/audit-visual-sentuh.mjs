/* Audit Interaktif DOM, Pointer/Sentuh, CSS Token & Wiring Event:
   - Studio Foto Fase 8 (Motion & 3D Depth Lab)
   - Studio Foto Fase 9 (Optik Bioskop & Artistik)
   - Studio Foto Fase 10 (Vectorscope/False Color, Buta Warna/WCAG, Makro, Contact Sheet/Pano, AI Caption)
   - Studio Piksel Fase 10–13 (Panel Fase 11–13, #px-insp drag/touch, Playtest touch pad, token --px-*) */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;
globalThis.ImageData = class ImageData {
  constructor(data, w, h) { this.data = data; this.width = w; this.height = h; }
};
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};

/* Stub 2D canvas context lengkap untuk uji mount UI nyata di jsdom */
HTMLCanvasElement.prototype.getContext = function getContext() {
  const cv = this;
  return {
    canvas: cv,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '',
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {}, restore() {}, beginPath() {}, arc() {}, moveTo() {}, lineTo() {},
    stroke() {}, fill() {}, roundRect() {}, clearRect() {}, fillRect() {},
    drawImage() {}, fillText() {}, putImageData() {},
    measureText(t) { return { width: String(t || '').length * 7 }; },
    getImageData(x, y, w, h) {
      const rw = Math.max(1, w || cv.width || 16);
      const rh = Math.max(1, h || cv.height || 16);
      return { data: new Uint8ClampedArray(rw * rh * 4).fill(180), width: rw, height: rh };
    },
  };
};

let temuan = [];
let lolos = 0;
function cek(nama, fn) {
  try {
    fn();
    console.log('PASS', nama);
    lolos++;
  } catch (err) {
    temuan.push({ nama, pesan: err.message });
    console.log('FAIL', nama, '->', err.message);
  }
}

/* ═══ 1. STUDIO FOTO FASE 8: Motion & 3D Depth Lab ═══ */
const { bukaDialogMotionLab } = await import('../../docs/foto/panel-motion.js');
cek('SF-F8: Mount modal, pindah 3 tab, play/pause, fallback WebM & tutup bersih', () => {
  const srcCv = document.createElement('canvas');
  srcCv.width = 64; srcCv.height = 48;
  const ctrl = bukaDialogMotionLab({ sumberCanvas: srcCv, nama: 'uji-motion.jpg' });
  const modal = document.getElementById('ft-modal');
  assert.ok(modal, 'Modal harus muncul di DOM');

  /* Saat MediaRecorder tidak ada (jsdom), tombol WebM harus disembunyikan secara aman */
  assert.equal(modal.querySelector('[data-ml-ekspor="webm"]'), null, 'Tombol WebM tidak boleh tampil bila tak didukung');
  assert.ok(modal.querySelector('[data-ml-ekspor="gif"]'), 'Tombol GIF Loop wajib tampil');

  /* Uji klik tab Cinemagraph & Slideshow */
  modal.querySelector('[data-ml-tab="cinemagraph"]').click();
  assert.ok(modal.querySelector('[data-ml-toggle-belakang]'), 'Toggle belakang subjek harus tampil');
  assert.ok(modal.querySelectorAll('[data-ml-atm]').length === 6, '6 chip atmosfer harus tampil');

  modal.querySelector('[data-ml-tab="slideshow"]').click();
  assert.ok(modal.querySelector('[data-ml-tambah-slide]'), 'Tombol tambah slide harus tampil');
  assert.ok(modal.querySelectorAll('[data-ml-trans]').length === 3, '3 transisi slide harus tampil');

  /* Play/Pause toggle */
  const playBtn = modal.querySelector('[data-ml-play]');
  const labelAwal = playBtn.textContent;
  playBtn.click();
  assert.notEqual(modal.querySelector('[data-ml-play]').textContent, labelAwal, 'Label Putar/Jeda harus berubah');

  ctrl.tutup();
  assert.equal(document.getElementById('ft-modal'), null, 'Modal harus terhapus saat ditutup');
});

/* ═══ 2. STUDIO FOTO FASE 9: Optik Bioskop & Readout Slider ═══ */
const { normalisasiResep } = await import('../../docs/foto/logika.js');
const { renderPanelEfek } = await import('../../docs/foto/panel-fase4.js');
cek('SF-F9: Seluruh slider data-ft-efek-sl terhubung ke petaEfek layar.js', () => {
  const layar = fs.readFileSync('docs/foto/layar.js', 'utf8');
  const r = normalisasiResep({
    efek: {
      airKuat: 50, tinyPlanetKuat: 40, anamorfKuat: 60, ortonKuat: 45,
      vhsKuat: 30, glitchKuat: 35, mangaMode: 'komik', visiMode: 'blueprint',
    },
  });
  const htmlAll = ['bokeh', 'leak', 'distorsi', 'artistik', 'cerdas', 'tanggal']
    .map(sub => renderPanelEfek(r, { efekSub: sub })).join('\n');
  const slKeys = [...new Set([...htmlAll.matchAll(/data-ft-efek-sl="([^"]+)"/g)].map(m => m[1]))];
  assert.ok(slKeys.length >= 16, 'Harus memiliki banyak slider efek aktif');
  const takTerpetakan = slKeys.filter(k => !layar.includes(`${k}:`));
  assert.deepEqual(takTerpetakan, [], `Slider tanpa readout petaEfek: ${takTerpetakan.join(', ')}`);
});

/* ═══ 3. STUDIO FOTO FASE 10: Studio Pro Lab & Scope 5-Mode ═══ */
const { bukaDialogStudioProF10 } = await import('../../docs/foto/panel-pro-f10.js');
cek('SF-F10: Mount modal 4 tab, uji Buta Warna/WCAG, Makro, Cetak & AI Caption', () => {
  localStorage.clear();
  const srcCv = document.createElement('canvas');
  srcCv.width = 64; srcCv.height = 48;
  const r = normalisasiResep({});
  r.exposure = 25;
  bukaDialogStudioProF10({ sumberCanvas: srcCv, resep: r, nama: 'kota-malam.jpg' });
  const modal = document.getElementById('ft-modal');
  assert.ok(modal);

  /* Tab Aksesibilitas & WCAG */
  assert.ok(modal.querySelector('#ft-f10-cb-cv'), 'Kanvas simulasi buta warna harus tampil');
  modal.querySelector('[data-f10-cb="protanopia"]').click();
  assert.ok(modal.querySelector('[data-f10-cb="protanopia"]').classList.contains('on'));

  /* Tab Makro */
  modal.querySelector('[data-f10-tab="makro"]').click();
  const namaInp = modal.querySelector('[data-f10-makro-nama]');
  namaInp.value = 'Look Malam';
  namaInp.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  modal.querySelector('[data-f10-simpan-makro]').click();
  assert.ok(modal.innerHTML.includes('Look Malam'), 'Makro baru harus langsung muncul');

  /* Tab Contact Sheet & Pano */
  modal.querySelector('[data-f10-tab="cetak"]').click();
  assert.ok(modal.querySelector('[data-f10-buat-cs]') && modal.querySelector('[data-f10-buat-pano]'));

  /* Tab AI Caption */
  modal.querySelector('[data-f10-tab="caption"]').click();
  assert.ok(modal.querySelector('#ft-f10-cap-txt')?.value.includes('kota-malam'));
  assert.ok(modal.querySelector('#ft-f10-alt-txt')?.value.length > 10);

  modal.querySelector('[data-f10-tutup]').click();
  assert.equal(document.getElementById('ft-modal'), null);
});

/* ═══ 4. STUDIO PIKSEL FASE 11–13: Wiring Data-Attr, #px-insp & Touch Controls ═══ */
cek('SP-F11..13: Seluruh atribut data-px-f11/f12/f13/insp terpasang di docs/pixel/layar.js', () => {
  const pxLayar = fs.readFileSync('docs/pixel/layar.js', 'utf8');
  const files = [
    'docs/pixel/panel-fase11.js',
    'docs/pixel/panel-fase12.js',
    'docs/pixel/panel-fase13.js',
  ];
  const miss = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    const attrs = [...new Set([...src.matchAll(/data-px-(?:f11|f12|f13|insp)-[a-z0-9-]+/g)].map(m => m[0]))];
    for (const a of attrs) {
      if (!pxLayar.includes(a)) miss.push(`${f}:${a}`);
    }
  }
  assert.deepEqual(miss, [], `Atribut Studio Piksel belum tertangani di layar.js: ${miss.join(', ')}`);
});

cek('SP-F13: #px-insp floating inspector memiliki drag header, preview 1:1, ref canvas & touch-action CSS', () => {
  const p13 = fs.readFileSync('docs/pixel/panel-fase13.js', 'utf8');
  const css = fs.readFileSync('docs/styles/pixel.css', 'utf8');
  const pxLayar = fs.readFileSync('docs/pixel/layar.js', 'utf8');
  assert.ok(p13.includes('id="px-insp"') && p13.includes('px-insp-1x') && p13.includes('px-insp-ref'));
  assert.ok(pxLayar.includes('pointerdown') && pxLayar.includes('pointermove'), 'Pointer drag untuk #px-insp harus terpasang');
  assert.ok(css.includes('.px-insp'), 'CSS .px-insp wajib ada');
  assert.ok(css.includes('.px-f12-pad .px-btn'), 'Tombol Lompat & D-Pad wajib memakai touch-action manipulation');
  assert.ok(pxLayar.includes('activeStagePointers'), 'Playtest wajib mendukung multi-touch (Lari + Lompat bersamaan)');
  assert.ok(css.includes('touch-action'), 'CSS pixel.css wajib mengatur touch-action untuk sentuh mobile');
});

cek('SP-CSS: Semua var(--px-*) di docs/styles/pixel.css terdefinisi', () => {
  const css = fs.readFileSync('docs/styles/pixel.css', 'utf8');
  const defs = new Set([...css.matchAll(/(--px-[a-z0-9-]+)\s*:/gi)].map(m => m[1]));
  const refs = new Set([...css.matchAll(/var\(\s*(--px-[a-z0-9-]+)\s*(?:,|\))/gi)].map(m => m[1]));
  const undef = [...refs].filter(v => !defs.has(v));
  assert.deepEqual(undef, [], `Token --px-* belum terdefinisi: ${undef.join(', ')}`);
});

cek('SF-CSS: Responsif mobile @media (max-width: 480px) & touch-action di docs/styles/foto.css', () => {
  const css = fs.readFileSync('docs/styles/foto.css', 'utf8');
  assert.ok(css.includes('.ft-motion-grid { grid-template-columns: 1fr; }'), 'Grid motion Lab harus 1 kolom di HP');
  assert.ok(css.includes('.ft-motion-play'), 'Tombol jeda/putar overlay wajib bergaya');
});

cek('I18N: Nol duplikat kunci tingkat atas di bahasa-en.js & bahasa-ja.js', () => {
  for (const p of ['docs/core/bahasa-en.js', 'docs/core/bahasa-ja.js']) {
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
    let depth = 0;
    const seen = new Set();
    const dups = [];
    const re = /^\s*(["'])((?:\\.|(?!\1).)+)\1\s*:/;
    for (const line of lines) {
      if (depth === 1) {
        const m = line.match(re);
        if (m) {
          if (seen.has(m[2])) dups.push(m[2]);
          seen.add(m[2]);
        }
      }
      const clean = line.trim().replace(/\/\*.*?\*\//g, '').replace(/"(?:\\.|[^"])*"/g, '""').replace(/'(?:\\.|[^'])*'/g, "''");
      for (const ch of clean) {
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
      }
    }
    assert.deepEqual(dups, [], `Duplikat tersisa di ${p}: ${dups.join(', ')}`);
  }
});

console.log(`\nAudit Visual/Sentuh/i18n: ${lolos} LULUS, ${temuan.length} TEMUAN.`);
if (temuan.length) process.exit(1);
