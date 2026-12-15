/* Pengujian Komprehensif Studio Piksel Fase 7: Finishing Touches, Color Mastering & Clean-Up */
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  luminansiRec709, jarakRedmean, terdekatDiPalet, kunciBufferKePalet,
  efekAutoAA, efekSelOut, efekRimLight, efekDoubleOutline, efekInlineHighlight,
  efekBevelEmboss, efekInnerGlowShadow,
  deteksiCleanUp, perbaikiDoubles, perbaikiOrphans,
  hitungHistogram, efekLevels, PRESET_CURVES, bangunLutKurva, efekCurves,
  efekColorBalance, PRESET_GRADIENT_MAP, efekGradientMap, efekPosterize,
  efekThreshold, efekChromaticAberration, efekPixelBloom, efekVignette, efekSharpen,
  ubahBufferGrayscaleCek, ubahBufferSiluetCek,
} from '../../docs/pixel/finishing.js';
import {
  renderHistogramSvg, renderKurvaSvg, renderModalFinishing,
} from '../../docs/pixel/panel-fase7.js';
import {
  buatProyekBaru, buatRiwayat, buatSnapshotStruktur, resolveKunciCel, kunciCel,
} from '../../docs/pixel/mesin.js';
import { tambahFrame, tautkanCel } from '../../docs/pixel/animasi.js';
import { hexKeU32, u32KeRgba, rgbaKeU32 } from '../../docs/pixel/warna.js';
import { EN } from '../../docs/core/bahasa-en.js';
import { JA } from '../../docs/core/bahasa-ja.js';

let passed = 0;
let failed = 0;
function test(nama, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${nama}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ ${nama}`);
    console.error('   ', err.stack || err.message);
  }
}

function isiKotak(buf, w, x0, y0, kw, kh, col) {
  for (let y = y0; y < y0 + kh; y++) {
    for (let x = x0; x < x0 + kw; x++) {
      buf[y * w + x] = col;
    }
  }
}

console.log('══ Studio Piksel Fase 7 — Finishing, Color Mastering & Clean-Up ══');

/* 1. Helper warna & Palette-Lock */
test('luminansiRec709, jarakRedmean, terdekatDiPalet & kunciBufferKePalet', () => {
  assert.equal(Math.round(luminansiRec709(0, 0, 0)), 0);
  assert.equal(Math.round(luminansiRec709(255, 255, 255)), 255);
  assert.ok(luminansiRec709(0, 255, 0) > luminansiRec709(255, 0, 0));
  assert.ok(luminansiRec709(255, 0, 0) > luminansiRec709(0, 0, 255));
  assert.equal(jarakRedmean(10, 20, 30, 10, 20, 30), 0);

  const pal = new Uint32Array([hexKeU32('#000000'), hexKeU32('#ffffff'), hexKeU32('#ff0000')]);
  const buf = new Uint32Array([
    0,
    rgbaKeU32(230, 10, 15, 255),
    rgbaKeU32(250, 248, 245, 255),
    rgbaKeU32(8, 12, 10, 255),
    rgbaKeU32(20, 20, 200, 180),
  ]);
  const ch = kunciBufferKePalet(buf, pal);
  assert.ok(ch > 0);
  assert.equal(buf[0], 0);
  assert.equal(buf[1], hexKeU32('#ff0000'));
  assert.equal(buf[2], hexKeU32('#ffffff'));
  assert.equal(buf[3], hexKeU32('#000000'));
  // Alpha tetap terjaga saat dikunci ke palet
  assert.equal(u32KeRgba(buf[4]).a, 180);
  const palSet = new Set([...pal].map(c => c & 0x00ffffff));
  for (let i = 1; i < buf.length; i++) {
    assert.ok(palSet.has(buf[i] & 0x00ffffff), 'Warna hasil wajib ada di palet proyek');
  }
  assert.equal(terdekatDiPalet(10, 20, 30, 255, new Uint32Array(0)), rgbaKeU32(10, 20, 30, 255));
});

/* 2. P7.1 Finishing Touches */
test('efekAutoAA menghaluskan sudut tangga & menghormati jagaSiluet + mask', () => {
  const w = 16, h = 16;
  const buf = new Uint32Array(w * h);
  const bg = hexKeU32('#202840');
  const fg = hexKeU32('#f0d080');
  buf.fill(bg);
  for (let i = 0; i < 6; i++) {
    buf[(4 + i) * w + (4 + i)] = fg;
    buf[(4 + i) * w + (5 + i)] = fg;
  }
  const ch = efekAutoAA(buf, w, h, { intensitas: 'sedang', jagaSiluet: true });
  assert.ok(ch > 0, 'Harus menambahkan piksel AA pada sudut tangga internal');

  // Kotak solid 8x8 tidak boleh menghasilkan AA false-positive
  const sq = new Uint32Array(w * h).fill(bg);
  isiKotak(sq, w, 4, 4, 8, 8, fg);
  assert.equal(efekAutoAA(sq, w, h, { intensitas: 'tajam', jagaSiluet: true }), 0, 'Kotak solid tidak boleh kena AA');

  // Jaga siluet luar pada sprite transparan
  const sil = new Uint32Array(w * h);
  for (let i = 0; i < 5; i++) {
    sil[(5 + i) * w + (5 + i)] = fg;
    sil[(5 + i) * w + (6 + i)] = fg;
  }
  const chSil = efekAutoAA(sil, w, h, { intensitas: 'tajam', jagaSiluet: true });
  assert.equal(chSil, 0, 'Siluet luar transparan tidak boleh ditambahi pixel bocor saat jagaSiluet=true');

  // Edge case kanvas kosong & 1x1
  assert.equal(efekAutoAA(new Uint32Array(1), 1, 1), 0);
});

test('efekSelOut membedakan sisi cahaya & bayangan sesuai sudut', () => {
  const w = 16, h = 16;
  const buf = new Uint32Array(w * h);
  isiKotak(buf, w, 4, 4, 8, 8, hexKeU32('#181820')); // outline gelap
  isiKotak(buf, w, 5, 5, 6, 6, hexKeU32('#e05040')); // isi merah terang
  const ch = efekSelOut(buf, w, h, { sudutDerajat: 225, kekuatan: 0.7 });
  assert.ok(ch > 0);
  const atasKiri = u32KeRgba(buf[4 * w + 5]);
  const bawahKanan = u32KeRgba(buf[11 * w + 10]);
  const lumTL = luminansiRec709(atasKiri.r, atasKiri.g, atasKiri.b);
  const lumBR = luminansiRec709(bawahKanan.r, bawahKanan.g, bawahKanan.b);
  assert.ok(lumTL > lumBR, `Sisi cahaya (${lumTL.toFixed(1)}) harus lebih terang dari bayangan (${lumBR.toFixed(1)})`);
});

test('efekRimLight, efekDoubleOutline, efekInlineHighlight, Bevel & Inner Glow/Shadow', () => {
  const w = 16, h = 16;
  const base = hexKeU32('#4060a0');

  // Rim Light 1px
  const rim = new Uint32Array(w * h);
  isiKotak(rim, w, 4, 4, 8, 8, base);
  assert.ok(efekRimLight(rim, w, h, hexKeU32('#fff5aa'), { sudutDerajat: 225, kekuatan: 0.8 }) > 0);
  assert.notEqual(rim[4 * w + 4], base);
  assert.equal(rim[11 * w + 11], base, 'Sisi berlawanan cahaya tidak kena rim');

  // Double-Outline tidak menimpa subjek
  const dbl = new Uint32Array(w * h);
  isiKotak(dbl, w, 5, 5, 4, 4, base);
  const cIn = hexKeU32('#0b0b12');
  const cOut = hexKeU32('#f4f4f8');
  assert.ok(efekDoubleOutline(dbl, w, h, cIn, cOut, { arah: 4 }) > 0);
  assert.equal(dbl[6 * w + 6], base, 'Isi sprite tetap utuh');
  assert.equal(dbl[4 * w + 6], cIn, 'Ring dalam 1px');
  assert.equal(dbl[3 * w + 6], cOut, 'Ring luar 1px');

  // Inline Highlight hanya mengenai ring 1px DI DALAM garis tepi luar (dist === 1)
  const inl = new Uint32Array(w * h);
  isiKotak(inl, w, 4, 4, 8, 8, base);
  const cLine = hexKeU32('#ffffff');
  assert.ok(efekInlineHighlight(inl, w, h, cLine, { kekuatan: 1.0 }) > 0);
  assert.equal(inl[4 * w + 4], base, 'Outline luar tidak tertimpa inline');
  assert.equal(inl[5 * w + 5], cLine, 'Ring dalam 1px tepat di dalam tepi kena inline');
  assert.equal(inl[7 * w + 7], base, 'Tengah bentuk tidak disentuh inline');

  // Bevel Timbul vs Cekung memiliki polaritas berlawanan
  const bvUp = new Uint32Array(w * h);
  const bvDn = new Uint32Array(w * h);
  isiKotak(bvUp, w, 4, 4, 8, 8, base);
  isiKotak(bvDn, w, 4, 4, 8, 8, base);
  assert.ok(efekBevelEmboss(bvUp, w, h, { sudutDerajat: 225, terbenam: false, kekuatan: 0.7 }) > 0);
  assert.ok(efekBevelEmboss(bvDn, w, h, { sudutDerajat: 225, terbenam: true, kekuatan: 0.7 }) > 0);
  const uTL = u32KeRgba(bvUp[4 * w + 5]);
  const dTL = u32KeRgba(bvDn[4 * w + 5]);
  assert.ok(luminansiRec709(uTL.r, uTL.g, uTL.b) > luminansiRec709(dTL.r, dTL.g, dTL.b), 'Bevel timbul lebih terang di tepi cahaya daripada cekung');

  // Inner Glow & Inner Shadow
  const ig = new Uint32Array(w * h);
  const is = new Uint32Array(w * h);
  isiKotak(ig, w, 2, 2, 12, 12, hexKeU32('#202030'));
  isiKotak(is, w, 2, 2, 12, 12, hexKeU32('#d0d0e0'));
  assert.ok(efekInnerGlowShadow(ig, w, h, hexKeU32('#40e0ff'), { radius: 2, mode: 'glow', kekuatan: 0.8 }) > 0);
  assert.ok(efekInnerGlowShadow(is, w, h, hexKeU32('#080810'), { radius: 2, mode: 'shadow', kekuatan: 0.8 }) > 0);
  assert.equal(ig[8 * w + 8], hexKeU32('#202030'), 'Pusat di luar radius glow tetap murni');
  assert.notEqual(ig[2 * w + 8], hexKeU32('#202030'), 'Tepi dalam kena glow');
});

/* 3. P7.2 Color Mastering & Post-Processing */
test('hitungHistogram & efekLevels (RGB/R/G/B/A + clamping)', () => {
  const buf = new Uint32Array([
    0,
    rgbaKeU32(0, 100, 200, 255),
    rgbaKeU32(128, 128, 128, 255),
    rgbaKeU32(255, 200, 50, 128),
  ]);
  const hist = hitungHistogram(buf);
  assert.equal(hist.totalPiksel, 3);
  assert.equal(hist.r[0], 1);
  assert.equal(hist.r[128], 1);
  assert.equal(hist.r[255], 1);
  assert.equal(hist.a[128], 1);
  assert.equal(hist.a[255], 2);

  // Mask membatasi hitungan histogram
  const mask = new Uint8Array([0, 1, 0, 0]);
  const hm = hitungHistogram(buf, mask);
  assert.equal(hm.totalPiksel, 1);

  const lBuf = buf.slice();
  assert.ok(efekLevels(lBuf, { channel: 'rgb', inBlack: 20, inWhite: 230, gamma: 1.3 }) > 0);
  assert.equal(lBuf[0], 0, 'Piksel transparan tidak tersentuh');
  assert.ok(efekLevels(buf.slice(), { channel: 'r', outBlack: 40, outWhite: 210 }) > 0);
  const aBuf = buf.slice();
  assert.ok(efekLevels(aBuf, { channel: 'a', outBlack: 50, outWhite: 200 }) > 0);
  assert.equal(aBuf[0], 0, 'Levels Alpha tidak boleh mengubah latar transparan menjadi opaque');
});

test('PRESET_CURVES, bangunLutKurva, efekCurves & efekColorBalance (aman terhadap objek parsial)', () => {
  assert.equal(PRESET_CURVES.length, 6);
  for (const pr of PRESET_CURVES) {
    const lut = bangunLutKurva(pr.titik);
    assert.equal(lut.length, 256);
    for (let i = 0; i < 256; i++) {
      assert.ok(lut[i] >= 0 && lut[i] <= 255);
    }
  }
  const buf = new Uint32Array([rgbaKeU32(30, 30, 30, 255), rgbaKeU32(128, 128, 128, 255), rgbaKeU32(220, 220, 220, 255)]);
  assert.ok(efekCurves(buf.slice(), PRESET_CURVES[2].titik) > 0);

  // Partial objects tidak boleh menghasilkan NaN
  const cb = buf.slice();
  efekColorBalance(cb, { shadow: { r: 30 }, mid: {}, highlight: { b: -25 } });
  const c0 = u32KeRgba(cb[0]);
  assert.ok(Number.isFinite(c0.r) && Number.isFinite(c0.g) && Number.isFinite(c0.b));
  assert.ok(c0.r > 30, 'Shadow merah harus naik');
});

test('PRESET_GRADIENT_MAP (6 ramp) + efekGradientMap dither & non-dither', () => {
  assert.equal(PRESET_GRADIENT_MAP.length, 6);
  const w = 16, h = 4;
  const buf = new Uint32Array(w * h);
  for (let x = 0; x < w; x++) {
    const v = Math.round((x / (w - 1)) * 255);
    for (let y = 0; y < h; y++) buf[y * w + x] = rgbaKeU32(v, v, v, 255);
  }
  for (const gm of PRESET_GRADIENT_MAP) {
    const b1 = buf.slice();
    const b2 = buf.slice();
    assert.ok(efekGradientMap(b1, w, h, gm.stops, { dither: false }) > 0);
    assert.ok(efekGradientMap(b2, w, h, gm.stops, { dither: true }) > 0);
  }
});

test('Posterize, Threshold 1-Bit, Chromatic Aberration, Pixel Bloom, Vignette, Sharpen', () => {
  const w = 16, h = 16;
  const grad = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = Math.round(((x + y) / (w + h - 2)) * 255);
      grad[y * w + x] = rgbaKeU32(v, 255 - v, Math.round(v * 0.5), 255);
    }
  }

  // Posterize menghasilkan ≤ level nilai unik per kanal
  const pos = grad.slice();
  assert.ok(efekPosterize(pos, 3) > 0);
  const uniqR = new Set([...pos].map(c => u32KeRgba(c).r));
  assert.ok(uniqR.size <= 3, `Posterize level 3 harus ≤3 nilai unik, dapat ${uniqR.size}`);

  // Threshold 1-Bit hanya 2 warna (kustom maupun default noir/kertas)
  const thr = grad.slice();
  assert.ok(efekThreshold(thr, w, h, 128, { dither: false, warnaGelap: 0xff000000, warnaTerang: 0xffffffff }) > 0);
  for (const c of thr) assert.ok(c === 0xff000000 || c === 0xffffffff);
  const thrDef = grad.slice();
  assert.ok(efekThreshold(thrDef, w, h, 128, { dither: true }) > 0);
  assert.equal(new Set(thrDef).size, 2);

  // Chromatic Aberration (RGB Split): R bergeser ke kanan (+dx), B ke kiri (-dx)
  const ca = new Uint32Array(w * h);
  isiKotak(ca, w, 6, 6, 4, 4, hexKeU32('#ffffff'));
  assert.ok(efekChromaticAberration(ca, w, h, { dx: 2, dy: 0 }) > 0);
  const pKiri = u32KeRgba(ca[7 * w + 4]);
  const pKanan = u32KeRgba(ca[7 * w + 11]);
  assert.ok(pKiri.b > pKiri.r && pKanan.r > pKanan.b, 'RGB split harus memisahkan kanal B (kiri) & R (kanan)');

  // Pixel Bloom memancarkan cahaya ke piksel transparan di sekitar piksel terang
  const bl = new Uint32Array(w * h);
  bl[8 * w + 8] = hexKeU32('#ffffff');
  assert.ok(efekPixelBloom(bl, w, h, { ambang: 200, intensitas: 0.7 }) > 0);
  assert.ok(u32KeRgba(bl[8 * w + 9]).a > 0, 'Halo bloom harus muncul di tetangga');

  // Vignette menggelapkan sudut lebih dari tengah
  const vig = new Uint32Array(w * h).fill(hexKeU32('#c0c0c0'));
  assert.ok(efekVignette(vig, w, h, { kekuatan: 0.8, dither: false }) > 0);
  assert.ok(u32KeRgba(vig[0]).r < u32KeRgba(vig[8 * w + 8]).r, 'Sudut harus lebih gelap dari pusat');

  // Sharpen meningkatkan kontras tepi dan menjaga alpha
  const sh = new Uint32Array(w * h).fill(hexKeU32('#505050'));
  isiKotak(sh, w, 6, 6, 4, 4, hexKeU32('#b0b0b0'));
  assert.ok(efekSharpen(sh, w, h, { kekuatan: 0.8 }) > 0);
  assert.ok(u32KeRgba(sh[6 * w + 6]).r > 0xb0, 'Tepi terang harus makin tegas saat di-sharpen');
});

/* 4. P7.3 Clean-Up Suite & Non-Destructive Inspection */
test('deteksiCleanUp mendeteksi doubles, orphans & banding lalu auto-fix bekerja bersih', () => {
  const w = 16, h = 16;
  const buf = new Uint32Array(w * h);
  const c = hexKeU32('#f0f0f0');
  // Bentuk sudut L (double) di (4,4) -> (5,4) -> (5,5)
  buf[4 * w + 4] = c;
  buf[4 * w + 5] = c;
  buf[5 * w + 5] = c;
  // Orphan stray pixel terisolasi di (12,12)
  buf[12 * w + 12] = c;

  const d1 = deteksiCleanUp(buf, w, h);
  assert.ok(d1.doubles.length >= 1, 'Harus mendeteksi L-corner double');
  assert.ok(d1.orphans.some(pt => pt.x === 12 && pt.y === 12), 'Harus mendeteksi orphan pixel (12,12)');

  const fxD = perbaikiDoubles(buf, w, h);
  const fxO = perbaikiOrphans(buf, w, h);
  assert.ok(fxD >= 1, 'perbaikiDoubles harus menghapus minimal 1 double');
  assert.equal(fxO, 1, 'perbaikiOrphans harus menghapus tepat 1 orphan');
  assert.equal(buf[12 * w + 12], 0);
  const d2 = deteksiCleanUp(buf, w, h);
  assert.equal(d2.orphans.length, 0);

  // Kotak solid tidak boleh dianggap doubles
  const solid = new Uint32Array(w * h);
  isiKotak(solid, w, 3, 3, 8, 8, hexKeU32('#3399ff'));
  const dSolid = deteksiCleanUp(solid, w, h);
  assert.equal(dSolid.doubles.length, 0, 'Kotak solid 8×8 tidak boleh menghasilkan false-positive doubles');
  assert.equal(dSolid.orphans.length, 0);

  // Grayscale Value-Check & Silhouette Check
  const col = new Uint32Array([0, rgbaKeU32(255, 64, 32, 255), rgbaKeU32(10, 200, 120, 180), rgbaKeU32(10, 200, 120, 60)]);
  const gs = col.slice();
  ubahBufferGrayscaleCek(gs);
  assert.equal(gs[0], 0);
  const g1 = u32KeRgba(gs[1]);
  assert.equal(g1.r, g1.g);
  assert.equal(g1.g, g1.b);
  assert.equal(g1.a, 255);
  assert.equal(u32KeRgba(gs[2]).a, 180);

  const sil = col.slice();
  ubahBufferSiluetCek(sil, 0xffdce4e8);
  assert.equal(sil[0], 0);
  assert.equal(sil[1], 0xffdce4e8);
  assert.equal(u32KeRgba(sil[2]).a, 255, 'Siluet mengeraskan tepi semi-opak (>120) agar pose terbaca tegas');
  assert.equal(u32KeRgba(sil[3]).a, 60, 'Siluet menjaga pendar tipis (<=120)');
});

/* 5. Batch Multi-Frame + Linked Cels Atomic Undo/Redo */
test('Batch multi-frame mendeduplikasi Linked Cels & Undo/Redo atomik', () => {
  const p = buatProyekBaru({ lebar: 8, tinggi: 8 });
  const rw = buatRiwayat();
  const k0 = kunciCel(p.layer[0].id, p.frame[0].id);
  p.cels[k0][0] = hexKeU32('#ff4040');
  tambahFrame(p);
  tautkanCel(p, 0, 1); // Frame 1 menaut ke Frame 0 (same cel buffer!)
  tambahFrame(p);
  const k2 = kunciCel(p.layer[0].id, p.frame[2].id);
  p.cels[k2][0] = hexKeU32('#ff4040');

  const sebelum = buatSnapshotStruktur(p);
  const seen = new Set();
  for (const f of p.frame) {
    const kr = resolveKunciCel(p, p.layer[0].id, f.id);
    if (seen.has(kr)) continue;
    seen.add(kr);
    efekLevels(p.cels[kr], { outWhite: 128 });
  }
  assert.equal(seen.size, 2, 'Linked cel tidak boleh diproses dua kali');
  rw.dorongStruktur(sebelum, buatSnapshotStruktur(p));
  assert.ok(u32KeRgba(p.cels[k0][0]).r < 140);
  assert.ok(u32KeRgba(p.cels[k2][0]).r < 140);

  assert.equal(rw.undo(p), true);
  assert.equal(p.cels[k0][0], hexKeU32('#ff4040'), 'Undo memulihkan frame 0');
  assert.equal(p.cels[k2][0], hexKeU32('#ff4040'), 'Undo memulihkan frame 2');

  assert.equal(rw.redo(p), true);
  assert.ok(u32KeRgba(p.cels[k0][0]).r < 140, 'Redo menerapkan ulang ke seluruh frame');
});

/* 6. Render Modal SVG, Wiring Antar-Modul & Paritas i18n */
test('renderModalFinishing (3 tab + 5 sub-tab), SVG Histogram & Curves bebas error', () => {
  const p = buatProyekBaru({ lebar: 16, tinggi: 16 });
  p.cels[kunciCel(p.layer[0].id, p.frame[0].id)][10] = hexKeU32('#41a6f6');
  const opsi = { cekGrayscale: false, cekSiluet: false, cekCleanUp: false, tagAktifId: '' };
  const baseSt = {
    tab: 'finishing', subWarna: 'levels', cakupan: 'cel', kunciPalet: false, tampilAsli: false,
    sudut: 225, kekuatan: 55, radius: 2, aaLevel: 'sedang', aaJagaSiluet: true,
    warnaFxHex: '', warnaFx2Hex: '',
    lvlCh: 'rgb', lvlInBlack: 0, lvlGamma: 1, lvlInWhite: 255, lvlOutBlack: 0, lvlOutWhite: 255,
    kurvaPreset: 'linear', kurvaTitik: [0, 64, 128, 192, 255],
    balShR: 0, balShB: 0, balMidR: 0, balMidG: 0, balHiR: 0, balHiB: 0,
    gradMapId: PRESET_GRADIENT_MAP[0].id, gradMapDither: false,
    bloomThr: 185, caDx: 1, vigDither: true, postLevel: 4, thrVal: 128,
  };
  const hist = hitungHistogram(p.cels[kunciCel(p.layer[0].id, p.frame[0].id)]);
  const diag = deteksiCleanUp(p.cels[kunciCel(p.layer[0].id, p.frame[0].id)], 16, 16);

  assert.match(renderHistogramSvg(hist, 'rgb'), /<svg[^>]*px-f7-hist/);
  assert.match(renderHistogramSvg(hist, 'a'), /rgba\(148,163,184,0\.38\)/);
  assert.match(renderHistogramSvg({ totalPiksel: 0 }), /px-f7-hist-kosong/);
  assert.match(renderKurvaSvg(baseSt.kurvaTitik), /<svg[^>]*px-f7-curve/);

  const views = [
    renderModalFinishing(p, opsi, { ...baseSt, tab: 'finishing' }),
    ...['levels', 'curves', 'balance', 'gradmap', 'fx'].map(sub =>
      renderModalFinishing(p, opsi, { ...baseSt, tab: 'warna', subWarna: sub }, { hist })
    ),
    renderModalFinishing(p, opsi, { ...baseSt, tab: 'cleanup' }, { diag }),
  ];
  for (const html of views) {
    assert.ok(html.includes('px-f7-modal'));
    assert.ok(!html.includes('undefined'), 'Tidak boleh ada string undefined di HTML modal');
    assert.ok(!html.includes('NaN'), 'Tidak boleh ada NaN di HTML modal');
    assert.ok(!html.includes('pxIco('), 'Tidak boleh ada helper undefined pxIco');
  }
});

test('Integrasi penuh layar.js, kanvas-view.js, panel-fase6.js & paritas i18n EN/JA Fase 7', () => {
  const layar = fs.readFileSync('docs/pixel/layar.js', 'utf8');
  const kview = fs.readFileSync('docs/pixel/kanvas-view.js', 'utf8');
  const pf6 = fs.readFileSync('docs/pixel/panel-fase6.js', 'utf8');
  const pf7 = fs.readFileSync('docs/pixel/panel-fase7.js', 'utf8');
  const css = fs.readFileSync('docs/styles/pixel.css', 'utf8');
  const rm = fs.readFileSync('docs/pixel/ROADMAP-STUDIO-PIKSEL.md', 'utf8');

  assert.ok(layar.includes("from './finishing.js"), 'layar.js mengimpor finishing.js');
  assert.ok(layar.includes("from './panel-fase7.js"), 'layar.js mengimpor panel-fase7.js');
  assert.ok(layar.includes('data-px-modal="finishing"'), 'Topbar memiliki tombol Finishing Pro');
  assert.ok(layar.includes('terapkanOperasiBatch'), 'layar.js memakai terapkanOperasiBatch');
  assert.ok(layar.includes('intensitas: stF7.aaLevel'), 'layar.js memakai nama opsi intensitas untuk Auto-AA');
  assert.ok(layar.includes('sudutDerajat: stF7.sudut'), 'layar.js memakai nama opsi sudutDerajat');
  assert.ok(layar.includes('terbenam: true'), 'layar.js memakai nama opsi terbenam untuk Bevel');
  assert.ok(layar.includes('intensitas: kek'), 'layar.js memakai nama opsi intensitas untuk Bloom');
  assert.ok(!kview.includes('[bx, by] of dg.'), 'kanvas-view.js memakai objek {x,y} bukan tuple');
  assert.ok(kview.includes('pt.x * zoom'), 'kanvas-view.js membaca pt.x/pt.y dari deteksiCleanUp');
  assert.ok(kview.includes('ubahBufferGrayscaleCek'), 'kanvas-view.js mendukung Grayscale Value-Check');
  assert.ok(kview.includes('ubahBufferSiluetCek'), 'kanvas-view.js mendukung Silhouette Check');
  assert.ok(kview.includes('deteksiCleanUp'), 'kanvas-view.js merender overlay diagnostik Clean-Up');
  assert.ok(kview.includes('getSeleksiMask'), 'kanvas-view.js mengekspor getSeleksiMask');
  assert.ok(pf6.includes('modal:finishing'), 'Quick Thumb Menu menyediakan pintasan Finishing');
  assert.ok(css.includes('.px-f7-modal'), 'pixel.css memuat gaya modal Fase 7');
  assert.ok(rm.includes('Fase 7') && rm.includes('Fase 8') && rm.includes('Fase 9'), 'Roadmap mencatat Fase 7–9');

  // Pastikan seluruh kunci tr() di panel-fase7.js & preset tersedia di EN & JA
  const keys = new Set();
  for (const m of pf7.matchAll(/\btr\('([^']+)'/g)) keys.add(m[1]);
  for (const p of PRESET_CURVES) keys.add(p.nama);
  for (const p of PRESET_GRADIENT_MAP) keys.add(p.nama);
  const missEn = [...keys].filter(k => !(k in EN));
  const missJa = [...keys].filter(k => !(k in JA));
  assert.deepEqual(missEn, [], `Kunci EN Fase 7 hilang: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `Kunci JA Fase 7 hilang: ${missJa.join(', ')}`);
});

console.log(`\nHasil Fase 7: ${passed} lulus, ${failed} gagal`);
if (failed > 0) process.exit(1);
