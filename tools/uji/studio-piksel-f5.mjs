/**
 * Uji otomatis Studio Piksel Fase 5 (Animated GIF89a LZW, Sprite Sheet + JSON Atlas,
 * ZIP CRC32, Format .harapx, Konversi Pixelate Foto, & Audit Ekosistem).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buatProyekBaru, ambilCelAktif, tambahLayer, komposisiFrame } from '../../docs/pixel/mesin.js';
import { tambahFrame, tautkanCel, tambahTag } from '../../docs/pixel/animasi.js';
import {
  encodeGifAnimasi, buatSpriteSheet, hitungCrc32, buatArsipZip,
  serialisasiHarapx, deserialisasiHarapx,
} from '../../docs/pixel/ekspor-industri.js';
import { pixelateRgbaKeBuffer, ekstrakPaletAdaptif } from '../../docs/pixel/pixelate.js';
import { hexKeU32 } from '../../docs/pixel/warna.js';

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Studio Piksel Fase 5 (Ekspor Industri & Pixelate Foto) ===');

uji('P5.1a Animated GIF89a + LZW Encoder menghasilkan biner GIF valid dengan NETSCAPE2.0 & delay', () => {
  const p = buatProyekBaru({ nama: 'Slime', lebar: 8, tinggi: 8 });
  const hijau = hexKeU32('#38b764');
  const kuning = hexKeU32('#ffcd75');
  ambilCelAktif(p).buf.fill(hijau, 0, 16);
  tambahFrame(p, { durasi: 150 });
  ambilCelAktif(p).buf.fill(kuning, 16, 32);
  tambahFrame(p, { durasi: 200 });
  ambilCelAktif(p).buf.fill(hijau, 32, 48);
  const tag = tambahTag(p, { nama: 'jump', dari: 1, ke: 2 });

  const gifAll = encodeGifAnimasi(p, { skala: 2, latarHex: null });
  assert.ok(gifAll instanceof Uint8Array && gifAll.length > 60);
  // Header GIF89a
  assert.equal(String.fromCharCode(...gifAll.subarray(0, 6)), 'GIF89a');
  // Dimensi logical screen 16×16 (little-endian)
  assert.equal(gifAll[6] | (gifAll[7] << 8), 16);
  assert.equal(gifAll[8] | (gifAll[9] << 8), 16);
  // Mengandung NETSCAPE2.0 untuk animasi multi-frame & diakhiri trailer 0x3B
  const asStr = Array.from(gifAll, b => String.fromCharCode(b)).join('');
  assert.ok(asStr.includes('NETSCAPE2.0'), 'GIF multi-frame wajib memuat blok NETSCAPE2.0');
  assert.equal(gifAll[gifAll.length - 1], 0x3b, 'GIF wajib diakhiri trailer 0x3B');

  // Filter berdasarkan Frame Tag hanya mengekspor 2 frame (ukuran lebih kecil dari 3 frame)
  const gifTag = encodeGifAnimasi(p, { skala: 2, tagId: tag.id });
  assert.equal(String.fromCharCode(...gifTag.subarray(0, 6)), 'GIF89a');
  assert.ok(gifTag.length < gifAll.length);
});

uji('P5.1b Sprite Sheet (Horizontal / Vertical / Grid) + JSON Atlas standar Aseprite/Godot/Phaser', () => {
  const p = buatProyekBaru({ nama: 'Hero Walk', lebar: 8, tinggi: 6 });
  const c0 = hexKeU32('#41a6f6');
  const c1 = hexKeU32('#ef7d57');
  ambilCelAktif(p).buf[0] = c0;
  tambahFrame(p, { durasi: 100 });
  ambilCelAktif(p).buf[0] = c1;
  tambahFrame(p, { durasi: 140 });
  tambahFrame(p, { durasi: 180 });
  tambahTag(p, { nama: 'walk', dari: 0, ke: 3 });

  // Horizontal 4 frame @ skala 2 + padding 2px => w = 4*16 + 3*2 = 70, h = 12
  const shH = buatSpriteSheet(p, { tata: 'horizontal', skala: 2, padding: 2, namaGambar: 'hero.png' });
  assert.equal(shH.w, 70);
  assert.equal(shH.h, 12);
  assert.equal(shH.data[0], c0);
  assert.equal(shH.data[18], c1); // frame 1 mulai di x = 16 + 2 = 18
  assert.equal(shH.json.meta.image, 'hero.png');
  assert.equal(Object.keys(shH.json.frames).length, 4);
  assert.equal(shH.json.meta.frameTags[0].name, 'walk');

  // Grid 4 frame => 2×2
  const shG = buatSpriteSheet(p, { tata: 'grid', skala: 1, padding: 0 });
  assert.equal(shG.cols, 2);
  assert.equal(shG.rows, 2);
  assert.equal(shG.w, 16);
  assert.equal(shG.h, 12);

  // Vertical 4 frame => 1×4
  const shV = buatSpriteSheet(p, { tata: 'vertical', skala: 1, padding: 1 });
  assert.equal(shV.w, 8);
  assert.equal(shV.h, 4 * 6 + 3);
});

uji('P5.1c Encoder ZIP murni (Store + CRC-32 IEEE) valid secara struktur biner', () => {
  // Vektor standar IEEE CRC-32 untuk "123456789" adalah 0xCBF43926
  const crc = hitungCrc32(new TextEncoder().encode('123456789'));
  assert.equal(crc, 0xcbf43926);

  const zip = buatArsipZip([
    { nama: 'frame-001.png', data: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) },
    { nama: 'metadata.json', data: '{"frames":1}' },
  ]);
  // Signature Local File Header PK\x03\x04 di offset 0
  assert.equal(zip[0], 0x50); assert.equal(zip[1], 0x4b); assert.equal(zip[2], 0x03); assert.equal(zip[3], 0x04);
  // Signature EOCD PK\x05\x06 di 22 byte terakhir & jumlah entri = 2
  const eocd = zip.length - 22;
  assert.equal(zip[eocd], 0x50); assert.equal(zip[eocd + 1], 0x4b);
  assert.equal(zip[eocd + 2], 0x05); assert.equal(zip[eocd + 3], 0x06);
  assert.equal(zip[eocd + 8] | (zip[eocd + 9] << 8), 2);
});

uji('P5.1d Berkas Proyek Portabel .harapx round-trip 100% utuh (Layer, Blend, Linked Cel, & Tags)', () => {
  const p = buatProyekBaru({ nama: 'Ksatria', lebar: 8, tinggi: 8 });
  const l2 = tambahLayer(p, 'Bayangan');
  l2.blend = 'multiply';
  l2.alphaLock = true;
  l2.clipping = true;
  const warna = hexKeU32('#a7f070');
  ambilCelAktif(p).buf[5] = warna;
  tambahFrame(p, { durasi: 180 });
  tautkanCel(p, 1, 1, 0);
  tambahTag(p, { nama: 'idle', dari: 0, ke: 1, warna: '#38bdf8' });

  const teks = serialisasiHarapx(p);
  const pulih = deserialisasiHarapx(teks);
  assert.equal(pulih.nama, 'Ksatria');
  assert.equal(pulih.layer.length, 2);
  assert.equal(pulih.layer[1].blend, 'multiply');
  assert.equal(pulih.layer[1].alphaLock, true);
  assert.equal(pulih.layer[1].clipping, true);
  assert.equal(pulih.frame.length, 2);
  assert.equal(pulih.frame[1].durasi, 180);
  assert.equal(pulih.tags[0].nama, 'idle');
  assert.equal(komposisiFrame(pulih, 1)[5], 0); // clipping ke layer 0 kosong
  // Validasi penolakan berkas rusak
  assert.throws(() => deserialisasiHarapx('{"format":"bukan"}'));
});

uji('P5.2 Impor & Pixelate Foto: Downsampling, Palet Kurasi/Adaptif, Bayer 4×4, & Floyd-Steinberg', () => {
  // Buat gambar gradien foto sintetis 32×32 (merah di kiri -> biru di kanan)
  const srcW = 32, srcH = 32;
  const rgba = new Uint8ClampedArray(srcW * srcH * 4);
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const i = (y * srcW + x) * 4;
      rgba[i] = Math.round((1 - x / (srcW - 1)) * 255);
      rgba[i + 1] = 40;
      rgba[i + 2] = Math.round((x / (srcW - 1)) * 255);
      rgba[i + 3] = 255;
    }
  }

  const pal2 = ['#ff2222', '#2244ff'];
  const uMerah = hexKeU32('#ff2222');
  const uBiru = hexKeU32('#2244ff');

  for (const mode of ['none', 'bayer4', 'floyd']) {
    const out = pixelateRgbaKeBuffer(rgba, srcW, srcH, 16, 16, { paletHex: pal2, dither: mode });
    assert.equal(out.length, 256);
    // Semua piksel output wajib murni berasal dari palet target (0 warna liar/blur!)
    for (const px of out) assert.ok(px === uMerah || px === uBiru, `Mode ${mode} wajib patuh palet`);
    assert.equal(out[0], uMerah);
    assert.equal(out[15], uBiru);
  }

  // Palet Adaptif Median-Cut 8 warna
  const adaptif = ekstrakPaletAdaptif(
    [{ r: 255, g: 0, b: 0 }, { r: 0, g: 255, b: 0 }, { r: 0, g: 0, b: 255 }, { r: 255, g: 255, b: 0 }],
    4,
  );
  assert.equal(adaptif.length, 4);

  const outAuto = pixelateRgbaKeBuffer(rgba, srcW, srcH, 8, 8, { paletHex: null, jumlahWarna: 6, dither: 'none' });
  const unik = new Set(outAuto);
  assert.ok(unik.size >= 2 && unik.size <= 6, 'Palet adaptif 6 warna harus menghasilkan <= 6 warna unik');
});

uji('P5.3 Audit Integrasi Ekosistem Hara & Ikon SVG 100%', () => {
  const layar = fs.readFileSync('docs/pixel/layar.js', 'utf8');
  assert.ok(layar.includes('simpanBerkasPerangkat'), 'Ekspor wajib memakai simpanBerkasPerangkat (Android MediaStore + Web)');
  assert.ok(layar.includes('bukaBlobKeStudio'), 'Wajib terintegrasi langsung ke Studio Foto Hara');
  assert.ok(layar.includes('data-px-soundtrack'), 'Wajib terintegrasi ke Soundtrack Musik Hara');
  assert.ok(layar.includes('data-px-simpan-catatan'), 'Wajib terintegrasi ke Catatan Hara');

  const html = fs.readFileSync('docs/index.html', 'utf8');
  const syms = new Set([...html.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]));
  const used = [...layar.matchAll(/pxIco\('([^']+)'\)/g)].map(m => m[1]);
  const missing = used.filter(id => !syms.has(id));
  assert.deepEqual(missing, [], 'Semua ikon SVG di layar.js wajib tersedia di docs/index.html');
});

console.log(`\nSemua ${lulus}/6 uji Studio Piksel Fase 5 LULUS!`);
