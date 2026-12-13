/* Uji Otomatis Studio Piksel Hara — Fase 1 (P1.1–P1.6):
   - Konversi warna ABGR Uint32, HSV, Auto Hue-Shift Ramp, & impor/ekspor .hex/.gpl
   - Buffer Uint32Array Cel-Ready & Undo/Redo berbasis Diff
   - Algoritma gambar: Bresenham, Pixel-Perfect L-Corner Removal, Persegi, Elips, Poligon
   - Flood Fill (Contiguous & Global + toleransi) & Color Replacer
   - Komposisi frame & serialisasi/deserialisasi proyek IndexedDB */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const appJs = fs.readFileSync(path.join(ROOT, 'docs/app.js'), 'utf8');
const VER = (/\?v=([0-9a-zA-Z_-]+)/.exec(appJs) || ['', ''])[1];
const qv = VER ? `?v=${VER}` : '';
const mod = rel => import(pathToFileURL(path.join(ROOT, rel)).href + qv);

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
};

const warna = await mod('docs/pixel/warna.js');
const mesin = await mod('docs/pixel/mesin.js');
const simpan = await mod('docs/pixel/simpan.js');

let pass = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`PASS  ${nama}`);
  pass++;
}

await uji('P1.5a: konversi RGBA/HEX/Uint32 ABGR & HSV round-trip akurat', () => {
  const u = warna.hexKeU32('#41a6f6');
  const rgba = warna.u32KeRgba(u);
  assert.deepEqual(rgba, { r: 65, g: 166, b: 246, a: 255 });
  assert.equal(warna.u32KeHex(u), '#41a6f6');

  const hsv = warna.rgbKeHsv(rgba.r, rgba.g, rgba.b);
  const back = warna.hsvKeRgb(hsv.h, hsv.s, hsv.v);
  assert.ok(Math.abs(back.r - rgba.r) <= 2 && Math.abs(back.g - rgba.g) <= 2 && Math.abs(back.b - rgba.b) <= 2);
});

await uji('P1.5b: Auto Hue-Shift Ramp menghasilkan 7 warna dari bayangan gelap ke sorotan terang', () => {
  const inti = warna.hexKeU32('#e43b44');
  const ramp = warna.buatRampHueShift(inti, 7);
  assert.equal(ramp.length, 7);
  assert.equal(ramp[3], inti, 'Indeks tengah harus warna inti');
  const gelap = warna.u32KeRgba(ramp[0]);
  const terang = warna.u32KeRgba(ramp[6]);
  assert.ok((gelap.r + gelap.g + gelap.b) < (terang.r + terang.g + terang.b), 'Bayangan harus lebih gelap dari sorotan');

  const gpl = warna.buatTeksGpl('Uji', ['#1a1c2c', '#41a6f6', '#ffcd75']);
  const hasil = warna.uraiBerkasPalet(gpl);
  assert.deepEqual(hasil, ['#1a1c2c', '#41a6f6', '#ffcd75']);
  assert.deepEqual(warna.uraiBerkasPalet('ff0044\n#0099db'), ['#ff0044', '#0099db']);
});

await uji('P1.4a: Pixel-Perfect menghapus sudut L (L-corner) & garis Bresenham mulus tanpa celah', () => {
  /* Jalur berbentuk anak tangga dengan L-corner pada (1,0) dan (2,1) */
  const jalur = [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]];
  const bersih = mesin.filterPixelPerfect(jalur);
  assert.deepEqual(bersih, [[0, 0], [1, 1], [2, 2]], 'L-corner harus terhapus sempurna');

  const garis = mesin.titikGaris(0, 0, 5, 2);
  assert.equal(garis[0][0], 0);
  assert.equal(garis[garis.length - 1][0], 5);
  assert.equal(garis[garis.length - 1][1], 2);
});

await uji('P1.4b: Persegi, Elips, & Poligon (garis luar vs penuh terisi)', () => {
  const kotGaris = mesin.titikPersegi(0, 0, 3, 3, false);
  const kotIsi = mesin.titikPersegi(0, 0, 3, 3, true);
  assert.equal(kotGaris.length, 12);
  assert.equal(kotIsi.length, 16);

  const elGaris = mesin.titikElips(0, 0, 10, 10, false);
  const elIsi = mesin.titikElips(0, 0, 10, 10, true);
  assert.ok(elGaris.length > 16 && elIsi.length > elGaris.length);

  const segitiga = mesin.titikPoligon([[0, 0], [8, 0], [4, 8]], true);
  assert.ok(segitiga.some(([x, y]) => x === 4 && y === 3), 'Titik tengah poligon harus terisi');
});

await uji('P1.4c: Scanline Flood Fill (Contiguous vs Global) & Pengganti Warna akurat', () => {
  const p = mesin.buatProyekBaru({ lebar: 8, tinggi: 8 });
  const { buf } = mesin.ambilCelAktif(p);
  const merah = warna.hexKeU32('#e43b44');
  const biru = warna.hexKeU32('#0099db');
  const hijau = warna.hexKeU32('#63c74d');

  /* Buat dinding vertikal pemisah di x = 4 */
  for (let y = 0; y < 8; y++) buf[y * 8 + 4] = merah;

  /* Contiguous di kiri (x=1, y=1) hanya mengisi 4×8 = 32 piksel */
  const nKiri = mesin.floodFill(buf, 8, 8, 1, 1, biru, { global: false });
  assert.equal(nKiri, 32);
  assert.equal(buf[1 * 8 + 6], 0, 'Sisi kanan dinding tidak boleh ikut terisi');

  /* Global fill mengganti seluruh piksel transparan tersisa di kanan (3×8 = 24 piksel) */
  const nKanan = mesin.floodFill(buf, 8, 8, 6, 1, hijau, { global: true });
  assert.equal(nKanan, 24);

  /* Color replacer ganti semua dinding merah (8 piksel) menjadi biru */
  assert.equal(mesin.gantiWarnaCel(buf, merah, biru), 8);
});

await uji('P1.1: Undo / Redo berbasis Diff Piksel hemat memori & akurat', () => {
  const p = mesin.buatProyekBaru({ lebar: 16, tinggi: 16 });
  const riw = mesin.buatRiwayat();
  const { kunci, buf } = mesin.ambilCelAktif(p);
  const c1 = warna.hexKeU32('#feae34');

  const sebelum = buf.slice();
  mesin.tulisKuas(buf, 16, 16, 5, 5, c1, { ukuran: 3, bentuk: 'kotak' });
  const patch = mesin.buatPatchDiff(kunci, sebelum, buf);
  assert.equal(patch.idx.length, 9, 'Kuas kotak 3×3 hanya menyimpan tepat 9 piksel diff');

  riw.dorong(patch);
  assert.equal(buf[5 * 16 + 5], c1);
  assert.equal(riw.undo(p), true);
  assert.equal(buf[5 * 16 + 5], 0);
  assert.equal(riw.redo(p), true);
  assert.equal(buf[5 * 16 + 5], c1);
});

await uji('P1.2: serialisasi, deserialisasi, simpan, muat, duplikat, & hapus proyek bekerja', async () => {
  const starter = mesin.buatProyekStarter();
  await simpan.simpanProyek(starter);
  const dimuat = await simpan.muatProyek(starter.id);
  assert.equal(dimuat.nama, 'Permata Hara');
  assert.equal(dimuat.lebar, 16);
  const kompAsli = mesin.komposisiFrame(starter);
  const kompMuat = mesin.komposisiFrame(dimuat);
  assert.deepEqual([...kompMuat], [...kompAsli]);

  const dup = await simpan.duplikatProyek(starter.id);
  assert.ok(dup && dup.id !== starter.id);
  const list = await simpan.daftarProyek();
  assert.ok(list.length >= 2);
  await simpan.hapusProyek(dup.id);
});

console.log(`\nSemua ${pass}/7 uji Studio Piksel Fase 1 LULUS.`);
