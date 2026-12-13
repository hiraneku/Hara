/**
 * Uji otomatis Studio Piksel Fase 3 (Alat Artistik Advanced & Perbaikan Bug Mobile/CSS).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  hitungTitikSimetri, nilaiPolaDither, tulisKuasDither, gambarGradienDither,
  geserShadingWarna, tulisKuasShading, tulisStamp,
  efekAutoOutline, efekDropShadow, efekColorSwap, efekHSB, efekInvert, efekDesaturate,
} from '../../docs/pixel/artistik.js';
import { tulisKuas } from '../../docs/pixel/mesin.js';
import { seleksiKotak } from '../../docs/pixel/seleksi-transform.js';
import { hexKeU32, u32KeRgba, rgbaKeU32 } from '../../docs/pixel/warna.js';

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Studio Piksel Fase 3 & Audit Bug ===');

uji('P3.1 Simetri Real-Time: H, V, 4-Arah, Diagonal, Radial, & sumbu geser', () => {
  const h = hitungTitikSimetri(2, 3, 16, 16, { mode: 'h', sumbuX: 8 });
  assert.equal(h.length, 2);
  assert.deepEqual(h[1], [13, 3]);

  const v = hitungTitikSimetri(2, 3, 16, 16, { mode: 'v', sumbuY: 8 });
  assert.equal(v.length, 2);
  assert.deepEqual(v[1], [2, 12]);

  const hv = hitungTitikSimetri(1, 2, 16, 16, { mode: 'hv', sumbuX: 8, sumbuY: 8 });
  assert.equal(hv.length, 4);

  const diag = hitungTitikSimetri(2, 5, 16, 16, { mode: 'diag', sumbuX: 8, sumbuY: 8 });
  assert.equal(diag.length, 4);

  const rad = hitungTitikSimetri(12, 8, 16, 16, { mode: 'radial', sumbuX: 8, sumbuY: 8, segmenRadial: 6 });
  assert.equal(rad.length, 6);

  // Sumbu digeser: sumbuX = 5, cermin dari x=2 adalah 2*5 - 1 - 2 = 7
  const geser = hitungTitikSimetri(2, 4, 16, 16, { mode: 'h', sumbuX: 5 });
  assert.deepEqual(geser[1], [7, 4]);
});

uji('P3.2 Dithering Brush & Gradient Dither (Checker, Bayer 2/4/8, Noise — 0 warna blur)', () => {
  for (const pola of ['checker', 'bayer2', 'bayer4', 'bayer8', 'noise']) {
    const n = nilaiPolaDither(3, 5, pola);
    assert.ok(n >= 0 && n <= 1, `Ambang ${pola} harus dalam [0..1]`);
  }

  const a = hexKeU32('#41a6f6');
  const b = hexKeU32('#1a1c2c');
  const buf = new Uint32Array(16 * 16);
  tulisKuasDither(buf, 16, 16, 8, 8, a, b, { ukuran: 8, pola: 'checker', densitas: 0.5 });
  let ca = 0, cb = 0;
  for (const px of buf) {
    assert.ok(px === 0 || px === a || px === b);
    if (px === a) ca++;
    if (px === b) cb++;
  }
  assert.equal(ca, 32);
  assert.equal(cb, 32);

  // Gradient Dither hanya memakai tepat 2 warna {a, b} (kiri penuh a, kanan penuh b)
  const gbuf = new Uint32Array(16 * 8);
  gambarGradienDither(gbuf, 16, 8, 0, 0, 15, 0, a, b, { pola: 'bayer4' });
  for (const px of gbuf) assert.ok(px === a || px === b, 'Gradient Dither wajib bebas blur');
  assert.equal(gbuf[0], a);
  assert.equal(gbuf[15], b);
});

uji('P3.3 Shading Brush (Lighten/Darken + Hue-Shift + anti double-shade) & Custom Stamp', () => {
  const dasar = hexKeU32('#38b764');
  const gelap = geserShadingWarna(dasar, { mode: 'darken', kekuatan: 0.16, hueShift: true });
  const terang = geserShadingWarna(dasar, { mode: 'lighten', kekuatan: 0.16, hueShift: true });
  assert.notEqual(gelap, dasar);
  assert.notEqual(terang, dasar);
  assert.ok(u32KeRgba(gelap).g < u32KeRgba(dasar).g);
  assert.ok(u32KeRgba(terang).g >= u32KeRgba(dasar).g);

  // Shading tidak menodai piksel transparan & guard Set mencegah double-shade dalam 1 sapuan
  const buf = new Uint32Array(8 * 8);
  buf[3 * 8 + 3] = dasar;
  const sentuh = new Set();
  tulisKuasShading(buf, 8, 8, 3, 3, { ukuran: 3, mode: 'darken', sudahDisentuh: sentuh });
  assert.equal(buf[0], 0);
  const sesudah1 = buf[3 * 8 + 3];
  assert.notEqual(sesudah1, dasar);
  tulisKuasShading(buf, 8, 8, 3, 3, { ukuran: 3, mode: 'darken', sudahDisentuh: sentuh });
  assert.equal(buf[3 * 8 + 3], sesudah1, 'Guard sudahDisentuh wajib mencegah double-shade');

  // Custom Stamp Brush + wrap-around Tiled Mode
  const stamp = { w: 2, h: 2, data: new Uint32Array([dasar, 0, 0, gelap]) };
  const sbuf = new Uint32Array(6 * 6);
  tulisStamp(sbuf, 6, 6, 0, 0, stamp, { wrap: true });
  assert.equal(sbuf[5 * 6 + 5], dasar);
  assert.equal(sbuf[0], gelap);
});

uji('P3.4 Efek 1-Ketuk: Auto-Outline (4/8, luar/dalam), Drop Shadow, Swap, HSB, Invert, Desaturate', () => {
  const merah = hexKeU32('#ff3333');
  const hitam = hexKeU32('#111111');
  const biru = hexKeU32('#2266ff');

  // Auto-Outline Luar 4-arah vs 8-arah pada 1 piksel di tengah (3,3)
  const b4 = new Uint32Array(7 * 7);
  b4[3 * 7 + 3] = merah;
  assert.equal(efekAutoOutline(b4, 7, 7, hitam, { arah: 4, posisi: 'luar' }), 4);
  assert.equal(b4[2 * 7 + 3], hitam);
  assert.equal(b4[2 * 7 + 2], 0); // diagonal kosong pada 4-arah

  const b8 = new Uint32Array(7 * 7);
  b8[3 * 7 + 3] = merah;
  assert.equal(efekAutoOutline(b8, 7, 7, hitam, { arah: 8, posisi: 'luar' }), 8);
  assert.equal(b8[2 * 7 + 2], hitam); // diagonal terisi pada 8-arah

  // Auto-Outline Dalam pada kotak 3×3
  const bin = new Uint32Array(7 * 7);
  for (let y = 2; y <= 4; y++) for (let x = 2; x <= 4; x++) bin[y * 7 + x] = merah;
  assert.equal(efekAutoOutline(bin, 7, 7, hitam, { arah: 4, posisi: 'dalam' }), 8);
  assert.equal(bin[3 * 7 + 3], merah); // inti tetap merah!
  assert.equal(bin[2 * 7 + 2], hitam); // tepi jadi hitam!

  // Drop Shadow di belakang siluet
  const bsh = new Uint32Array(8 * 8);
  bsh[2 * 8 + 2] = merah;
  assert.equal(efekDropShadow(bsh, 8, 8, { dx: 2, dy: 2, warna: hitam, opacity: 0.5 }), 1);
  assert.equal(bsh[2 * 8 + 2], merah);
  assert.ok((bsh[4 * 8 + 4] >>> 24) > 0);

  // Color Swap menghormati mask seleksi
  const bsw = new Uint32Array([merah, biru, merah, biru]);
  const m = seleksiKotak(2, 2, 0, 0, 1, 0); // hanya baris 0
  efekColorSwap(bsw, merah, biru, { mask: m });
  assert.equal(bsw[0], biru);
  assert.equal(bsw[1], merah);
  assert.equal(bsw[2], merah); // baris 1 tidak tersentuh!

  // Invert & Desaturate & HSB menjaga alpha
  const bi = new Uint32Array([rgbaKeU32(100, 150, 200, 255), 0]);
  efekInvert(bi);
  assert.deepEqual(u32KeRgba(bi[0]), { r: 155, g: 105, b: 55, a: 255 });
  assert.equal(bi[1], 0);

  efekDesaturate(bi);
  const gr = u32KeRgba(bi[0]);
  assert.equal(gr.r, gr.g);
  assert.equal(gr.g, gr.b);

  const bhsb = new Uint32Array([hexKeU32('#ff0000')]);
  efekHSB(bhsb, { hue: 120, sat: 0, bright: 0 });
  const hRes = u32KeRgba(bhsb[0]);
  assert.ok(hRes.g > 200 && hRes.r < 30, 'Geser Hue +120° dari merah harus menjadi hijau');
});

uji('P3.5 Tiled Wrap pada tulisKuas & Audit Perbaikan Bug CSS/Mobile dari Screenshot', () => {
  const buf = new Uint32Array(8 * 8);
  const c = hexKeU32('#ffcd75');
  tulisKuas(buf, 8, 8, 0, 0, c, { ukuran: 3, wrap: true });
  // Kuas 3×3 di (0,0) dengan wrap wajib membungkus ke (7,7), (7,0), dan (0,7)!
  assert.equal(buf[7 * 8 + 7], c);
  assert.equal(buf[0 * 8 + 7], c);
  assert.equal(buf[7 * 8 + 0], c);

  // Audit perbaikan bug CSS: 0 variabel mati & body.px-ws-aktif menyembunyikan .bnav di mobile
  const css = fs.readFileSync('docs/styles/pixel.css', 'utf8');
  assert.ok(css.includes('body.px-ws-aktif .bnav'), 'Harus menyembunyikan bottom nav global saat editor aktif');
  assert.ok(!css.includes('--px-panel-2'), 'Tidak boleh ada variabel CSS mati --px-panel-2');
  assert.ok(!css.includes('--px-acc-soft'), 'Tidak boleh ada variabel CSS mati --px-acc-soft');
  assert.ok(!css.includes('--px-txt'), 'Tidak boleh ada variabel CSS mati --px-txt');
  assert.ok(css.includes('max-height: 86dvh'), 'Modal harus scrollable di layar HP');
});

console.log(`\nSemua ${lulus}/5 uji Studio Piksel Fase 3 & Audit Bug LULUS!`);
