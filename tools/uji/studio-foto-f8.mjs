/* Pengujian Studio Foto Fase 8 — Motion & 3D Depth Lab (F8.1–F8.3):
   - F8.1: 3D Depth Parallax (5 mode, loop eksak t=0 === t=1, paralaks foreground vs background, kabut depth)
   - F8.2: Cinemagraph & Atmosfer Hidup (6 preset, deterministik seeded, loop seamless, masking belakang subjek AI)
   - F8.3: Ken Burns Slideshow + Encoder GIF89a Foto (Median-Cut 256 warna, Bayer 4x4, LZW, NETSCAPE2.0, trailer 0x3b)
   - F8.4: Integrasi layar.js, ikon.js, foto.css, & ROADMAP-STUDIO-FOTO.md */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

/* Stub Canvas 2D minimal */
HTMLCanvasElement.prototype.getContext = function getContext() {
  const cv = this;
  return {
    canvas: cv,
    fillStyle: '#000',
    font: '',
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    calls: [],
    save() {}, restore() {}, beginPath() {}, roundRect() {}, fill() {},
    fillRect() { this.calls.push('fillRect'); },
    drawImage() { this.calls.push('drawImage'); },
    fillText(t) { this.calls.push('fillText:' + t); },
    measureText(t) { return { width: String(t || '').length * 8 }; },
  };
};

const {
  MODE_PARALLAX, ATMOSFER_PRESET, TRANSISI_SLIDE,
  siapkanPetaDepth01, hitungKameraParallax, prosesParallax3dRgba,
  buatPartikelAtmosfer, terapkanAtmosferRgba,
  hitungTransformKenBurns, renderFrameSlideshow,
  bangunPaletMedianCut, encodeLzwGifFoto, encodeGifDariFrames,
  dukungRekamWebm,
} = await import('../../docs/foto/motion-lab.js');

const { ikon } = await import('../../docs/foto/ikon.js');

let lolos = 0;
function uji(nama, fn) {
  fn();
  console.log('PASS', nama);
  lolos++;
}

function buatFotoUji(w = 40, h = 30) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  const depth = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const o = p * 4;
      /* Latar gradien biru gelap di atas, subjek terang merah di tengah-bawah */
      const diSubjek = x >= 14 && x <= 26 && y >= 10 && y <= 24;
      if (diSubjek) {
        rgba[o] = 230; rgba[o + 1] = 80; rgba[o + 2] = 60; rgba[o + 3] = 255;
        depth[p] = 0.95;
      } else {
        rgba[o] = Math.round((x / w) * 90);
        rgba[o + 1] = Math.round((y / h) * 140 + 40);
        rgba[o + 2] = Math.round(180 - (y / h) * 80);
        rgba[o + 3] = 255;
        depth[p] = 0.1 + (y / h) * 0.2;
      }
    }
  }
  return { w, h, rgba, depth };
}

uji('F8.1 — 3D Depth Parallax (5 mode, loop eksak t=0 === t=1, paralaks nyata & kabut)', () => {
  assert.equal(MODE_PARALLAX.length, 5);
  const { w, h, rgba, depth } = buatFotoUji(40, 30);
  const rgbaAsalSalin = new Uint8ClampedArray(rgba);

  for (const m of MODE_PARALLAX) {
    const c0 = hitungKameraParallax(m.id, 0, 70);
    const c1 = hitungKameraParallax(m.id, 1, 70);
    assert.ok(Math.abs(c0.ox - c1.ox) < 1e-6, `ox loop ${m.id}`);
    assert.ok(Math.abs(c0.oy - c1.oy) < 1e-6, `oy loop ${m.id}`);
    assert.ok(Math.abs(c0.dolly - c1.dolly) < 1e-6, `dolly loop ${m.id}`);

    const f0 = prosesParallax3dRgba(rgba, depth, w, h, { mode: m.id, fase01: 0, kuat: 70 });
    const f1 = prosesParallax3dRgba(rgba, depth, w, h, { mode: m.id, fase01: 1, kuat: 70 });
    assert.deepEqual(f0, f1, `frame t=0 === t=1 pada ${m.id}`);
  }

  /* Pada t=0.25 mode 'ayun', frame harus berbeda signifikan dari t=0 */
  const a0 = prosesParallax3dRgba(rgba, depth, w, h, { mode: 'ayun', fase01: 0, kuat: 85 });
  const a25 = prosesParallax3dRgba(rgba, depth, w, h, { mode: 'ayun', fase01: 0.25, kuat: 85 });
  let beda = 0;
  for (let i = 0; i < a0.length; i += 4) {
    if (Math.abs(a0[i] - a25[i]) > 3 || Math.abs(a0[i + 1] - a25[i + 1]) > 3) beda++;
  }
  assert.ok(beda > 40, `Expected motion displacement > 40 px, got ${beda}`);

  /* Kabut depth meningkatkan kecerahan area latar jauh (baris atas) */
  const tanpaKabut = prosesParallax3dRgba(rgba, depth, w, h, { mode: 'orbit', fase01: 0, kuat: 40, kabutKuat: 0 });
  const dgKabut = prosesParallax3dRgba(rgba, depth, w, h, { mode: 'orbit', fase01: 0, kuat: 40, kabutKuat: 90 });
  assert.ok(dgKabut[0] > tanpaKabut[0], 'Kabut harus mencerahkan latar jauh');

  /* siapkanPetaDepth01 fallback tanpa sumber selalu menghasilkan nilai [0, 1] */
  const dFall = siapkanPetaDepth01(null, 16, 12, '', '');
  assert.equal(dFall.length, 16 * 12);
  assert.ok(dFall[0] < dFall[dFall.length - 1], 'Bawah lebih dekat dari atas');

  /* Pastikan buffer sumber tidak dimutasi */
  assert.deepEqual(rgba, rgbaAsalSalin);
});

uji('F8.2 — Cinemagraph & Atmosfer Hidup (6 preset, deterministik, loop seamless, mask subjek)', () => {
  assert.deepEqual(
    ATMOSFER_PRESET.map(p => p.id),
    ['tanpa', 'hujan', 'salju', 'kunang', 'bokeh', 'asap']
  );

  const pA = buatPartikelAtmosfer('kunang', { jumlah: 32, seed: 1234 });
  const pB = buatPartikelAtmosfer('kunang', { jumlah: 32, seed: 1234 });
  assert.deepEqual(pA, pB, 'PRNG harus deterministik');

  const w = 48, h = 36;
  const dasar = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    dasar[o] = 20; dasar[o + 1] = 28; dasar[o + 2] = 44; dasar[o + 3] = 255;
  }

  for (const preset of ['hujan', 'salju', 'kunang', 'bokeh', 'asap']) {
    const f0 = terapkanAtmosferRgba(dasar, w, h, { preset, fase01: 0, intensitas: 85, kepadatan: 75, seed: 77 });
    const f1 = terapkanAtmosferRgba(dasar, w, h, { preset, fase01: 1, intensitas: 85, kepadatan: 75, seed: 77 });
    assert.deepEqual(f0, f1, `Loop t=0 === t=1 harus eksak untuk ${preset}`);
    let berubah = 0;
    for (let i = 0; i < f0.length; i += 4) {
      if (f0[i] !== dasar[i] || f0[i + 1] !== dasar[i + 1] || f0[i + 2] !== dasar[i + 2]) berubah++;
    }
    assert.ok(berubah > 15, `Preset ${preset} harus menggambar partikel (${berubah} px)`);
  }

  /* Uji masking 'Di Belakang Subjek AI': piksel alphaSubjek=1 tidak boleh tertimpa partikel */
  const maskFullSubjek = new Float32Array(w * h).fill(1);
  const masked = terapkanAtmosferRgba(
    dasar, w, h,
    { preset: 'kunang', fase01: 0.2, intensitas: 100, kepadatan: 100, diBelakangSubjek: true },
    maskFullSubjek
  );
  assert.deepEqual(masked, dasar, 'Subjek buram penuh harus menutupi semua partikel di belakangnya');
});

uji('F8.3 — Ken Burns Slideshow & Encoder GIF89a Foto (Median-Cut, Bayer 4x4, LZW, NETSCAPE2.0)', () => {
  assert.equal(TRANSISI_SLIDE.length, 3);
  const tf0 = hitungTransformKenBurns(0, 0, true);
  const tf1 = hitungTransformKenBurns(0, 1, true);
  assert.ok(tf1.skala > tf0.skala, 'Slide 0 melakukan zoom-in halus');
  const tfOff = hitungTransformKenBurns(2, 0.5, false);
  assert.equal(tfOff.skala, 1);

  const cv = document.createElement('canvas');
  cv.width = 160; cv.height = 120;
  const ctx = cv.getContext('2d');
  const slides = [
    { img: { width: 100, height: 80 }, judul: 'Pantai Senja' },
    { img: { width: 80, height: 100 }, judul: 'Kota Malam' },
    { img: { width: 120, height: 80 }, judul: 'Bukit Pagi' },
  ];
  for (const tr of TRANSISI_SLIDE) {
    renderFrameSlideshow(ctx, slides, 160, 120, 0.30, { transisi: tr.id, kenBurns: true });
    renderFrameSlideshow(ctx, slides, 160, 120, 0.96, { transisi: tr.id, kenBurns: true });
  }
  assert.ok(ctx.calls.some(c => c.startsWith('fillText:')), 'Caption pil harus tergambar');

  /* Median-Cut & GIF89a binary validity */
  const w = 24, h = 18;
  const frames = [];
  for (let f = 0; f < 3; f++) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        data[o] = Math.round((x / w) * 255);
        data[o + 1] = Math.round((y / h) * 255);
        data[o + 2] = (f * 70 + x * 4) & 255;
        data[o + 3] = 255;
      }
    }
    frames.push({ w, h, data });
  }
  const pal = bangunPaletMedianCut(frames.map(f => f.data), 64);
  assert.ok(pal.jumlahWarna >= 8 && pal.jumlahWarna <= 64);
  assert.equal(pal.palette.length, (1 << pal.bitSize) * 3);

  const lzwTest = encodeLzwGifFoto(new Uint8Array([0, 1, 2, 0, 1, 2, 3, 3, 3]), 2);
  assert.equal(lzwTest[0], 2);
  assert.equal(lzwTest[lzwTest.length - 1], 0);

  const gifDither = encodeGifDariFrames(frames, { fps: 12, loop: 0, dither: true, maksWarna: 64 });
  const gifPolos = encodeGifDariFrames(frames, { fps: 12, loop: 0, dither: false, maksWarna: 64 });
  assert.equal(String.fromCharCode(...gifDither.slice(0, 6)), 'GIF89a');
  assert.equal(gifDither[gifDither.length - 1], 0x3b, 'Trailer GIF 0x3b wajib');
  assert.equal(gifPolos[gifPolos.length - 1], 0x3b);
  assert.ok(Buffer.from(gifDither).includes(Buffer.from('NETSCAPE2.0')), 'Loop NETSCAPE2.0 wajib');
  assert.equal(typeof dukungRekamWebm(), 'boolean');
});

uji('F8.4 — Integrasi ikon.js, layar.js, foto.css, & ROADMAP-STUDIO-FOTO.md', () => {
  assert.ok(ikon('gerak').includes('<path'), 'Ikon gerak harus terdefinisi');
  const layar = fs.readFileSync('docs/foto/layar.js', 'utf8');
  assert.ok(layar.includes('bukaDialogMotionLab'));
  assert.ok(layar.includes('data-ft-aksi="motion-lab"'));
  const css = fs.readFileSync('docs/styles/foto.css', 'utf8');
  assert.ok(css.includes('.ft-motion-kartu') && css.includes('.ft-motion-stage'));
  const rm = fs.readFileSync('docs/foto/ROADMAP-STUDIO-FOTO.md', 'utf8');
  assert.ok(rm.includes('Fase 8 — Motion & 3D Depth Lab *(Selesai)*'));
  assert.ok(rm.includes('**F8.1**') && rm.includes('**F8.2**') && rm.includes('**F8.3**'));
});

console.log(`\nStudio Foto Fase 8: ${lolos}/4 tes LULUS.`);
