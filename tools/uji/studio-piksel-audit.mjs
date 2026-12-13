/**
 * Uji Regresi Deep Audit Studio Piksel (Fase 1–5):
 * 1. Real GIF89a + LZW Decoder round-trip piksel-per-piksel (memicu naik codeSize 3..12 bit & clear-code reset!)
 * 2. Merge Down (`gabungKeBawah`) tidak membocorkan piksel ke Linked Cel anak di frame lain
 * 3. `pangkasKanvas` dekat tepi kanan/bawah tidak membaca out-of-bounds & `hitungBboxKonten` menghormati Linked Cel
 * 4. `pixelateRgbaKeBuffer` box-average downsampling 2× eksak tanpa bocor piksel tetangga
 * 5. `hapusLayer` / `hapusFrame` menjaga indeks aktif tetap menunjuk elemen yang sama
 * 6. `.harapx` deserialisasi defensif (clamp durasi/tags & bersihkan celLinks yatim/self-loop)
 * 7. Kontrak integrasi ekosistem Musik Hara (`keadaan` + `togglePutar`) & Studio Foto (`bukaBlobKeStudio`)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buatProyekBaru, ambilCelAktif, tambahLayer, hapusLayer, gabungKeBawah, komposisiFrame, kunciCel,
} from '../../docs/pixel/mesin.js';
import { tambahFrame, hapusFrame, tautkanCel } from '../../docs/pixel/animasi.js';
import { pangkasKanvas, hitungBboxKonten } from '../../docs/pixel/seleksi-transform.js';
import { encodeGifAnimasi, deserialisasiHarapx, buatArsipZip } from '../../docs/pixel/ekspor-industri.js';
import { pixelateRgbaKeBuffer } from '../../docs/pixel/pixelate.js';
import { hexKeU32, rgbaKeU32 } from '../../docs/pixel/warna.js';

/** Decoder GIF89a + LZW murni standar untuk verifikasi ketat output `encodeGifAnimasi`. */
function decodeGifFramePertama(bytes) {
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), 'GIF89a');
  const w = bytes[6] | (bytes[7] << 8);
  const h = bytes[8] | (bytes[9] << 8);
  const packed = bytes[10];
  const gctFlag = (packed & 0x80) !== 0;
  const gctLen = gctFlag ? (1 << ((packed & 7) + 1)) : 0;
  let pos = 13;
  const gct = new Uint8Array(gctLen * 3);
  if (gctFlag) {
    gct.set(bytes.subarray(pos, pos + gctLen * 3));
    pos += gctLen * 3;
  }

  let transIdx = -1;
  while (pos < bytes.length) {
    const b = bytes[pos++];
    if (b === 0x21) { // Extension
      const label = bytes[pos++];
      if (label === 0xf9) {
        const sz = bytes[pos++];
        const flg = bytes[pos];
        const tIdx = bytes[pos + 3];
        if (flg & 1) transIdx = tIdx;
        pos += sz + 1; // + terminator
      } else {
        while (pos < bytes.length) {
          const sz = bytes[pos++];
          if (sz === 0) break;
          pos += sz;
        }
      }
    } else if (b === 0x2c) { // Image Descriptor
      const iw = bytes[pos + 4] | (bytes[pos + 5] << 8);
      const ih = bytes[pos + 6] | (bytes[pos + 7] << 8);
      pos += 9;
      const minCodeSize = bytes[pos++];
      const stream = [];
      while (pos < bytes.length) {
        const sz = bytes[pos++];
        if (sz === 0) break;
        for (let i = 0; i < sz; i++) stream.push(bytes[pos++]);
      }

      /* LZW Decode sesuai spesifikasi GIF89a */
      const clearCode = 1 << minCodeSize;
      const eoiCode = clearCode + 1;
      let codeSize = minCodeSize + 1;
      let bitPos = 0;
      const bacaKode = () => {
        let val = 0;
        for (let i = 0; i < codeSize; i++) {
          const byteIdx = bitPos >> 3;
          const bitIdx = bitPos & 7;
          if (byteIdx < stream.length) val |= ((stream[byteIdx] >> bitIdx) & 1) << i;
          bitPos++;
        }
        return val;
      };

      let table = [];
      const resetTable = () => {
        table = [];
        for (let i = 0; i < clearCode; i++) table[i] = [i];
        table[clearCode] = [];
        table[eoiCode] = [];
        codeSize = minCodeSize + 1;
      };
      resetTable();

      const outIdx = [];
      let prev = null;
      while (true) {
        const code = bacaKode();
        if (code === eoiCode) break;
        if (code === clearCode) {
          resetTable();
          prev = null;
          continue;
        }
        let entry;
        if (code < table.length) {
          entry = table[code];
        } else if (code === table.length && prev !== null) {
          entry = prev.concat(prev[0]);
        } else {
          throw new Error(`Korup LZW stream: kode ${code} >= panjang tabel ${table.length} pada piksel ${outIdx.length}`);
        }
        for (let i = 0; i < entry.length; i++) outIdx.push(entry[i]);
        if (prev !== null && table.length < 4096) {
          table.push(prev.concat(entry[0]));
          if (table.length === (1 << codeSize) && codeSize < 12) codeSize++;
        }
        prev = entry;
      }

      assert.equal(outIdx.length, iw * ih, 'Jumlah piksel ter-decode harus persis iw*ih');
      const rgba = new Uint32Array(iw * ih);
      for (let i = 0; i < outIdx.length; i++) {
        const idx = outIdx[i];
        if (idx === transIdx) { rgba[i] = 0; continue; }
        rgba[i] = rgbaKeU32(gct[idx * 3], gct[idx * 3 + 1], gct[idx * 3 + 2], 255);
      }
      return { w, h, iw, ih, rgba };
    } else if (b === 0x3b) break;
  }
  throw new Error('Tidak menemukan frame gambar GIF');
}

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Regresi Deep Audit Studio Piksel ===');

uji('Audit #1: GIF89a LZW Round-Trip piksel-per-piksel 100% eksak (64×64 pola acak memicu naik codeSize & reset 4096!)', () => {
  const p = buatProyekBaru({ nama: 'LzwStress', lebar: 64, tinggi: 64 });
  const pal = [
    0,
    hexKeU32('#1a1c2c'), hexKeU32('#5d275d'), hexKeU32('#b13e53'), hexKeU32('#ef7d57'),
    hexKeU32('#ffcd75'), hexKeU32('#a7f070'), hexKeU32('#38b764'), hexKeU32('#257179'),
    hexKeU32('#29366f'), hexKeU32('#3b5dc9'), hexKeU32('#41a6f6'), hexKeU32('#73eff7'),
    hexKeU32('#f4f4f4'), hexKeU32('#94b0c2'), hexKeU32('#566c86'),
  ];
  const { buf } = ambilCelAktif(p);
  let seed = 1337;
  for (let i = 0; i < buf.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    buf[i] = pal[seed % pal.length];
  }

  /* Skala 2 => 128×128 = 16.384 piksel, pasti memicu kenaikan bit 5→12 & ClearCode reset! */
  const gifBytes = encodeGifAnimasi(p, { skala: 2, latarHex: null });
  const dec = decodeGifFramePertama(gifBytes);
  assert.equal(dec.iw, 128);
  assert.equal(dec.ih, 128);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const asal = buf[y * 64 + x];
      assert.equal(dec.rgba[(y * 2) * 128 + (x * 2)], asal, `Mismatch di (${x},${y})`);
      assert.equal(dec.rgba[(y * 2 + 1) * 128 + (x * 2 + 1)], asal, `Mismatch skala di (${x},${y})`);
    }
  }
});

uji('Audit #2: Merge Down (`gabungKeBawah`) tidak membocorkan piksel L2:F1 ke Linked Cel anak L1:F2', () => {
  const p = buatProyekBaru({ lebar: 4, tinggi: 4 });
  const cBawah = hexKeU32('#3b5dc9');
  const cAtasF1 = hexKeU32('#ef7d57');
  const cAtasF2 = hexKeU32('#38b764');

  // L1:F1 diberi warna biru, F2 ditautkan ke F1 pada L1
  ambilCelAktif(p).buf[0] = cBawah;
  tambahFrame(p, { salin: false });
  tautkanCel(p, 0, 1, 0);

  // Tambah L2: F1 punya titik oranye di idx 1, F2 punya titik hijau di idx 2
  const l2 = tambahLayer(p, 'Atas');
  p.cels[kunciCel(l2.id, p.frame[0].id)][1] = cAtasF1;
  p.cels[kunciCel(l2.id, p.frame[1].id)][2] = cAtasF2;

  assert.equal(gabungKeBawah(p, 1), true);
  // Di F1: biru di 0, oranye di 1, kosong di 2
  const k0 = komposisiFrame(p, 0);
  assert.equal(k0[0], cBawah);
  assert.equal(k0[1], cAtasF1);
  assert.equal(k0[2], 0);
  // Di F2: biru di 0, KOSONG di 1 (tidak bocor oranye dari F1!), hijau di 2!
  const k1 = komposisiFrame(p, 1);
  assert.equal(k1[0], cBawah);
  assert.equal(k1[1], 0, 'Piksel L2:F1 tidak boleh bocor ke L1:F2!');
  assert.equal(k1[2], cAtasF2);
});

uji('Audit #3: `pangkasKanvas` dekat tepi kanan/bawah aman tanpa out-of-bounds & `hitungBboxKonten` cek Linked Cel', () => {
  const p = buatProyekBaru({ lebar: 10, tinggi: 10 });
  const merah = hexKeU32('#ff0044');
  ambilCelAktif(p).buf[9 * 10 + 9] = merah; // sudut kanan bawah (9,9)
  tambahFrame(p, { salin: false });
  tautkanCel(p, 0, 1, 0);
  const bb = hitungBboxKonten(p);
  assert.deepEqual(bb, { x: 9, y: 9, w: 4, h: 4 });

  assert.equal(pangkasKanvas(p, bb), true);
  assert.equal(p.lebar, 4);
  assert.equal(p.tinggi, 4);
  // Sudut (9,9) harus berada di (3,3) setelah geser aman sx=6, sy=6
  assert.equal(komposisiFrame(p, 0)[3 * 4 + 3], merah);
  assert.equal(komposisiFrame(p, 0)[0], 0);
});

uji('Audit #4: `pixelateRgbaKeBuffer` box-average 2× eksak tanpa bocor piksel tetangga', () => {
  // Gambar 4×2: kolom 0..1 murni merah, kolom 2..3 murni biru
  const rgba = new Uint8ClampedArray(4 * 2 * 4);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 4; x++) {
      const i = (y * 4 + x) * 4;
      rgba[i] = x < 2 ? 255 : 0;
      rgba[i + 1] = 0;
      rgba[i + 2] = x < 2 ? 0 : 255;
      rgba[i + 3] = 255;
    }
  }
  // Downsample ke 4×4 (pakai 8×4 -> 4×2 agar >= min 4)
  const srcW = 8, srcH = 8;
  const rgba2 = new Uint8ClampedArray(srcW * srcH * 4);
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const i = (y * srcW + x) * 4;
      const kiri = x < 4;
      rgba2[i] = kiri ? 255 : 0;
      rgba2[i + 1] = 0;
      rgba2[i + 2] = kiri ? 0 : 255;
      rgba2[i + 3] = 255;
    }
  }
  const pal = ['#ff0000', '#7f007f', '#0000ff'];
  const out = pixelateRgbaKeBuffer(rgba2, 8, 8, 4, 4, { paletHex: pal, dither: 'none' });
  const uMerah = hexKeU32('#ff0000');
  const uBiru = hexKeU32('#0000ff');
  // Kolom 1 (x=1, mengambil src x=2..3) HARUS murni merah, bukan ungu (bocor dari src x=4)!
  assert.equal(out[1], uMerah, 'Box-average 2× tidak boleh bocor ke kolom tetangga!');
  assert.equal(out[2], uBiru);
});

uji('Audit #5: `hapusLayer` & `hapusFrame` menjaga indeks aktif tetap konsisten', () => {
  const p = buatProyekBaru({ lebar: 8, tinggi: 8 });
  tambahLayer(p, 'L2');
  const l3 = tambahLayer(p, 'L3');
  assert.equal(p.layerAktif, 2);
  // Hapus layer 0 (di bawah layerAktif=2) => layerAktif harus tetap menunjuk L3 (kini idx 1)!
  assert.equal(hapusLayer(p, 0), true);
  assert.equal(p.layer[p.layerAktif].id, l3.id);

  tambahFrame(p);
  const f3 = tambahFrame(p);
  assert.equal(p.frameAktif, 2);
  assert.equal(hapusFrame(p, 0), true);
  assert.equal(p.frame[p.frameAktif].id, f3.id);
});

uji('Audit #6: `.harapx` defensif & ZIP UTF-8 flag (0x0800)', () => {
  const rusak = JSON.stringify({
    format: 'harapx',
    lebar: 4,
    tinggi: 4,
    frame: [{ id: 'F1', durasi: -999 }],
    tags: [{ id: 'T1', nama: 'idle', dari: -5, ke: 99 }],
    celLinks: { 'L1:F1': 'L1:F1', 'L1:F2': 'L9:F9' },
    cels: {},
  });
  const p = deserialisasiHarapx(rusak);
  assert.equal(p.frame[0].durasi, 20);
  assert.equal(p.tags[0].dari, 0);
  assert.equal(p.tags[0].ke, 0);
  assert.deepEqual(p.celLinks, {});

  const zip = buatArsipZip([{ nama: 'karya-piksel.png', data: new Uint8Array([1, 2, 3]) }]);
  assert.equal(zip[6] | (zip[7] << 8), 0x0800, 'ZIP wajib memakai flag UTF-8 0x0800');
});

uji('Audit #7: Kontrak Ekosistem Musik Hara (`keadaan` + `togglePutar`) & Studio Foto (`bukaBlobKeStudio`) valid', () => {
  const layarPx = fs.readFileSync('docs/pixel/layar.js', 'utf8');
  const musikMesin = fs.readFileSync('docs/musik/mesin.js', 'utf8');
  const fotoLayar = fs.readFileSync('docs/foto/layar.js', 'utf8');

  assert.ok(layarPx.includes('M.keadaan') && layarPx.includes('M.togglePutar'), 'Soundtrack wajib memakai API asli M.keadaan() & M.togglePutar()');
  assert.ok(!layarPx.includes('M.status(') && !layarPx.includes('M.toggle('), 'Tidak boleh memanggil API Musik yang tidak ada');
  assert.ok(musikMesin.includes('export function keadaan(') && musikMesin.includes('export function togglePutar('));
  assert.ok(fotoLayar.includes('export async function bukaBlobKeStudio('));
});

console.log(`\nSemua ${lulus}/7 uji regresi Deep Audit Studio Piksel LULUS!`);
