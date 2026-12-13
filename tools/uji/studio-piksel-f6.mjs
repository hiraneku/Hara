/**
 * Uji otomatis Studio Piksel — Fase 6 (P6.1–P6.5):
 *   P6.1 Bitmap Pixel Text Engine (3 font, multi-line, scale, align, outline, drop shadow)
 *   P6.2 Tilemap & Tileset (ekstraksi terdeduplikasi, stamp/erase/flip/rot, Tiled .tmj JSON)
 *   P6.3 Palette Remap, Indexed Color Swap, Instant Mood/Palette Remap, & Quantize Median-Cut
 *   P6.4 Tween/In-Between (easing, RotSprite, alpha, Motion Trail), Playback Speed, WebP/WebM export
 *   P6.5 Mobile UX & Ergonomi (2-finger Undo / 3-finger Redo hooks, Quick Thumb Menu, UI & i18n)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buatProyekBaru, ambilCelAktif, kunciCel } from '../../docs/pixel/mesin.js';
import { hexKeU32, u32KeHex } from '../../docs/pixel/warna.js';
import { hitungDurasiFrame as durasiFrame, tambahFrame } from '../../docs/pixel/animasi.js';
import {
  FONT_PIKSEL, renderTeksKeFragmen, renderTeksDariHex,
} from '../../docs/pixel/teks-piksel.js';
import {
  UKURAN_TILE, potongTileDariBuffer, transformasiTile,
  stempelTileKeBuffer, hapusTileDiBuffer, ekstrakTilesetDariProyek, buatTilemapTiledJson,
} from '../../docs/pixel/tilemap.js';
import {
  PRESET_SUASANA_PALET, ekstrakPaletDariProyek, terapkanPaletteSwap,
  remapKePalet, kuantisasiWarnaProyek,
} from '../../docs/pixel/palet-remap.js';
import {
  KECEPATAN_PUTAR, KURVA_EASING, hitungEasing,
  buatFrameTween, terapkanMotionTrail,
} from '../../docs/pixel/animasi-lanjut.js';
import {
  renderModalTeks, renderModalTilemap, renderModalRemap,
  renderModalTween, renderMenuCepatJempol,
} from '../../docs/pixel/panel-fase6.js';
import { renderIsiTimeline } from '../../docs/pixel/panel-timeline.js';
import { EN } from '../../docs/core/bahasa-en.js';
import { JA } from '../../docs/core/bahasa-ja.js';

let lulus = 0;
function tes(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('▶ Uji Studio Piksel Fase 6 (P6.1–P6.5)');

/* ── P6.1: Bitmap Pixel Text Engine ── */
tes('P6.1: 3 font bitmap tersedia & render teks tajam bebas blur', () => {
  assert.equal(FONT_PIKSEL.length, 3);
  for (const f of FONT_PIKSEL) {
    const frag = renderTeksKeFragmen('HARA 2026!', { font: f.id, warnaU32: hexKeU32('#ffffff') });
    assert.ok(frag.w > 0 && frag.h > 0, `font ${f.id} harus menghasilkan dimensi > 0`);
    const terisi = frag.data.filter(v => v !== 0).length;
    assert.ok(terisi > 20, `font ${f.id} harus memiliki piksel huruf`);
    // Setiap piksel harus murni warna primer (tanpa anti-aliasing abu-abu!)
    for (const v of frag.data) {
      assert.ok(v === 0 || v === (hexKeU32('#ffffff') >>> 0), 'tanpa anti-alias semi-transparan');
    }
  }
});

tes('P6.1: skala, multi-baris, auto-outline 1px, & drop shadow berfungsi presisi', () => {
  const polos = renderTeksDariHex('AB\nC', { font: 'mini3x5', warnaU32: hexKeU32('#ff0000'), skala: 2, rata: 'tengah' });
  const berEfek = renderTeksDariHex('AB\nC', {
    font: 'mini3x5', warnaU32: hexKeU32('#ff0000'), skala: 2, rata: 'tengah',
    outline: true, outlineHex: '#111111', bayangan: true,
  });
  assert.equal(berEfek.w, polos.w + 3, 'lebar +2 outline +1 shadow');
  assert.equal(berEfek.h, polos.h + 3, 'tinggi +2 outline +1 shadow');
  const uOut = hexKeU32('#111111') >>> 0;
  assert.ok(berEfek.data.includes(uOut), 'piksel outline harus dirender');
});

/* ── P6.2: Tilemap & Tileset ── */
tes('P6.2: potong, transformasi (flip/rot), stempel & hapus tile snap-to-grid', () => {
  assert.deepEqual(UKURAN_TILE, [8, 16, 32]);
  const p = buatProyekBaru({ lebar: 16, tinggi: 16 });
  const cel = ambilCelAktif(p).buf;
  const merah = hexKeU32('#ff2244') >>> 0;
  const biru = hexKeU32('#2266ff') >>> 0;
  // Gambar pola asimetris di tile (0,0) ukuran 8x8
  cel[0] = merah;       // (0,0)
  cel[1] = biru;        // (1,0)
  const tile = potongTileDariBuffer(cel, 16, 16, 0, 0, 8);
  assert.equal(tile.length, 64);
  assert.equal(tile[0], merah);
  assert.equal(tile[1], biru);

  // Flip horizontal: (0,0) pindah ke (7,0)
  const flipH = transformasiTile(tile, 8, { flipH: true });
  assert.equal(flipH[7], merah);
  assert.equal(flipH[6], biru);

  // Rotasi 90° CW: (0,0) pindah ke (7,0)
  const rot90 = transformasiTile(tile, 8, { rot: 90 });
  assert.equal(rot90[7], merah);
  assert.equal(rot90[8 + 7], biru);

  // Stempel ke sel (1,1) -> offset (8,8)
  stempelTileKeBuffer(cel, 16, 16, 1, 1, tile, 8);
  assert.equal(cel[8 * 16 + 8], merah);
  assert.equal(cel[8 * 16 + 9], biru);

  // Hapus sel (1,1)
  hapusTileDiBuffer(cel, 16, 16, 1, 1, 8);
  assert.equal(cel[8 * 16 + 8], 0);
  assert.equal(cel[8 * 16 + 9], 0);
});

tes('P6.2: ekstraksi Tileset terdeduplikasi & ekspor Tiled .tmj JSON valid', () => {
  const p = buatProyekBaru({ lebar: 16, tinggi: 16 });
  const cel = ambilCelAktif(p).buf;
  const c1 = hexKeU32('#38b764') >>> 0;
  const c2 = hexKeU32('#ffcd75') >>> 0;
  // Tile (0,0) & (1,0) identik -> harus terdeduplikasi jadi 1 tile unik!
  cel[0] = c1;
  cel[8] = c1;
  // Tile (0,1) beda
  cel[8 * 16 + 0] = c2;

  const { tiles, grid, cols, rows } = ekstrakTilesetDariProyek(p, 8);
  assert.equal(cols, 2);
  assert.equal(rows, 2);
  assert.equal(tiles.length, 2, '2 tile identik harus terdeduplikasi');
  assert.equal(grid[0], 1);
  assert.equal(grid[1], 1);
  assert.equal(grid[2], 2);
  assert.equal(grid[3], 0, 'sel kosong jadi gid 0');

  const { json } = buatTilemapTiledJson(p, 8, { namaTileset: 'demo-tileset.png' });
  assert.equal(json.type, 'map');
  assert.equal(json.tilewidth, 8);
  assert.equal(json.tileheight, 8);
  assert.equal(json.layers[0].data.length, 4);
  assert.equal(json.tilesets[0].tilecount, 2);
  assert.equal(json.tilesets[0].image, 'demo-tileset.png');
});

/* ── P6.3: Palette Remap, Indexed Color & Quantize ── */
tes('P6.3: ekstrak palet, Indexed Color Swap, Mood Remap, & Median-Cut Quantize', () => {
  assert.ok(PRESET_SUASANA_PALET.length >= 5);
  const p = buatProyekBaru({ lebar: 8, tinggi: 8 });
  const cel = ambilCelAktif(p).buf;
  const warna = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#ffffff', '#222222'];
  for (let i = 0; i < 64; i++) cel[i] = hexKeU32(warna[i % warna.length]) >>> 0;

  const pal = ekstrakPaletDariProyek(p, { cakupan: 'semua' });
  assert.equal(pal.length, 8);

  // Swap 1 warna: merah -> oranye
  const nSwap = terapkanPaletteSwap(p, { '#ff0000': '#ff8800' }, { cakupan: 'semua' });
  assert.equal(nSwap, 8);
  assert.equal(u32KeHex(cel[0]), '#ff8800');

  // Quantize dari 8 warna menjadi <= 4 warna
  const q = kuantisasiWarnaProyek(p, 4, { cakupan: 'semua', dither: false });
  assert.ok(q.paletHex.length <= 4);
  const palSesudah = ekstrakPaletDariProyek(p, { cakupan: 'semua' });
  assert.ok(palSesudah.length <= 4, `warna sesudah quantize harus <= 4, dapat ${palSesudah.length}`);

  // Remap ke suasana Malam Bulan (luminansi + dither)
  const malam = PRESET_SUASANA_PALET.find(x => x.id === 'malam');
  const nRemap = remapKePalet(p, malam.warna, { cakupan: 'semua', mode: 'luminansi', dither: true });
  assert.ok(nRemap > 0);
  const setMalam = new Set(malam.warna.map(x => x.toLowerCase()));
  for (const px of cel) {
    assert.ok(setMalam.has(u32KeHex(px).toLowerCase()), 'semua piksel harus terpetakan ke palet target');
  }
});

/* ── P6.4: Tween/In-Between, Motion Trail & Playback Speed ── */
tes('P6.4: 5 kurva easing, generator Tween (geser + RotSprite + fade + trail) & Playback Speed', () => {
  assert.equal(KURVA_EASING.length, 5);
  assert.ok(KECEPATAN_PUTAR.includes(0.25) && KECEPATAN_PUTAR.includes(2));
  for (const e of KURVA_EASING) {
    assert.equal(hitungEasing(0, e.id), 0);
    assert.equal(hitungEasing(1, e.id), 1);
  }
  const p = buatProyekBaru({ lebar: 16, tinggi: 16 });
  const c0 = ambilCelAktif(p).buf;
  // Gambar blok 2x2 di (2, 2)
  const w = hexKeU32('#41a6f6') >>> 0;
  c0[2 * 16 + 2] = w; c0[2 * 16 + 3] = w;
  c0[3 * 16 + 2] = w; c0[3 * 16 + 3] = w;

  const dibuat = buatFrameTween(p, {
    jumlah: 4, dx: 8, dy: 4, sudut: 0, alphaAwal: 100, alphaAkhir: 50,
    easing: 'linear', jejak: 2, warnaJejakHex: '#38bdf8',
  });
  assert.equal(dibuat, 4);
  assert.equal(p.frame.length, 5);
  // Frame terakhir (index 4) harus punya piksel tergeser ke (10, 6)
  const cAkhir = p.cels[kunciCel(p.layer[0].id, p.frame[4].id)];
  assert.ok(cAkhir[6 * 16 + 10] !== 0, 'blok harus berpindah ke (10,6) di frame terakhir');
  // Karena jejak=2, piksel bekas jejak juga ada di posisi sebelumnya!
  const jmlTerisiAkhir = cAkhir.filter(v => v !== 0).length;
  assert.ok(jmlTerisiAkhir > 4, 'motion trail harus menambahkan piksel jejak');

  // Tes terapkanMotionTrail terpisah
  const p2 = buatProyekBaru({ lebar: 8, tinggi: 8 });
  ambilCelAktif(p2).buf[0] = w;
  tambahFrame(p2, { duplikat: false });
  const c2f1 = p2.cels[kunciCel(p2.layer[0].id, p2.frame[1].id)];
  c2f1[4] = w;
  const nTrail = terapkanMotionTrail(p2, { panjang: 1 });
  assert.equal(nTrail, 1);
  const c2f1Baru = p2.cels[kunciCel(p2.layer[0].id, p2.frame[1].id)];
  assert.ok(c2f1Baru[0] !== 0, 'jejak frame 0 harus muncul di frame 1');
  assert.equal(c2f1Baru[4], w, 'piksel asli frame 1 tetap utuh');

  // Tes Playback Speed memengaruhi durasiFrame
  p.frame[0].durasi = 100;
  assert.equal(durasiFrame(p, 0, { kecepatanPutar: 1 }), 100);
  assert.equal(durasiFrame(p, 0, { kecepatanPutar: 2 }), 50);
  assert.equal(durasiFrame(p, 0, { kecepatanPutar: 0.5 }), 200);
});

/* ── P6.5: UI Renderers, Timeline Speed, Gesture Hooks, CSS & i18n EN/JA ── */
tes('P6.5: seluruh UI modal Fase 6, Quick Thumb Menu, Timeline Speed, CSS & i18n lengkap', () => {
  const p = buatProyekBaru({ lebar: 16, tinggi: 16 });
  ambilCelAktif(p).buf[0] = hexKeU32('#ef7d57') >>> 0;
  const hTeks = renderModalTeks({ teks: 'HI', font: 'retro5x7', skala: 1, jarakHuruf: 1, jarakBaris: 2, rata: 'tengah', outline: true, outlineHex: '#000000', bayangan: false }, '#ffffff');
  assert.ok(hTeks.includes('px-txt-prev') && hTeks.includes('data-px-txt-ok'));

  const hTm = renderModalTilemap(p, { tileUkuran: 16, tileFlipH: false, tileFlipV: false, tileRot: 0, tileHapusMode: false }, { tiles: [], pilihIdx: 0 });
  assert.ok(hTm.includes('data-px-tm-ekstrak') && hTm.includes('data-px-tm-exp-json'));

  const hRm = renderModalRemap(p, { tab: 'swap', cakupan: 'semua', peta: {}, targetId: 'mood:malam', mode: 'luminansi', dither: false, jumlah: 8 });
  assert.ok(hRm.includes('data-px-rm-ok-swap') && hRm.includes('data-px-rm-ekstrak'));

  const hTw = renderModalTween(p, { jumlah: 4, dx: 8, dy: 0, sudut: 0, alphaAkhir: 100, easing: 'ease-in-out', jejak: 1, pakaiWarnaJejak: false, warnaJejakHex: '#38bdf8' });
  assert.ok(hTw.includes('data-px-tw-ok') && hTw.includes('data-px-tw-trail'));

  const hThumb = renderMenuCepatJempol(true, { alat: 'pensil', warnaPrimer: hexKeU32('#41a6f6'), warnaSekunder: hexKeU32('#111111'), modePresisi: false }, true, false);
  assert.ok(hThumb.includes('data-px-thumb-toggle') && hThumb.includes('data-px-q="undo"') && hThumb.includes('data-px-q="modal:teks"'));

  const hTl = renderIsiTimeline(p, { kecepatanPutar: 0.5, modePutar: 'loop' }, false);
  assert.ok(hTl.includes('data-px-tl-spd') && hTl.includes('data-px-modal="tween"'));

  // Pastikan wiring di layar.js, kanvas-view.js, & pixel.css lengkap
  const layarSrc = fs.readFileSync('docs/pixel/layar.js', 'utf8');
  assert.ok(layarSrc.includes('onGestureUndo') && layarSrc.includes('onGestureRedo'), 'gesture undo/redo harus terhubung di layar.js');
  assert.ok(layarSrc.includes('data-px-unduh-webp') && layarSrc.includes('data-px-unduh-webm'), 'ekspor WebP & WebM harus ada di layar.js');
  const cvSrc = fs.readFileSync('docs/pixel/kanvas-view.js', 'utf8');
  assert.ok(cvSrc.includes('muatFragmenKeFloating') && cvSrc.includes('onGestureUndo') && cvSrc.includes('onGestureRedo'), 'kanvas-view.js harus punya 2/3-finger tap & floating loader');
  const cssSrc = fs.readFileSync('docs/styles/pixel.css', 'utf8');
  assert.ok(cssSrc.includes('.px-thumb-wrap') && cssSrc.includes('.px-tm-grid') && cssSrc.includes('.px-rm-presets'), 'CSS Fase 6 harus lengkap');

  // Cek kunci i18n EN & JA tidak kosong
  for (const k of ['Teks Piksel', 'Tilemap & Tileset', 'Palette Remap & Indexed Color', 'Tween / In-Between & Motion Trail', 'Menu Cepat Jempol', 'Urungkan (2 jari)', 'Ulangi (3 jari)']) {
    assert.ok(EN[k], `EN hilang: ${k}`);
    assert.ok(JA[k], `JA hilang: ${k}`);
  }
});

console.log(`✅ Semua ${lulus} pengujian Studio Piksel Fase 6 LULUS!`);
