/**
 * Uji otomatis Studio Piksel Fase 2 (Multi-Layer Pro, Seleksi, & Transformasi Tajam).
 */
import assert from 'node:assert/strict';
import {
  buatProyekBaru, kunciCel, buatRiwayat, buatSnapshotStruktur,
  tambahLayer, hapusLayer, duplikatLayer, geserUrutanLayer, gabungKeBawah,
  tulisKuas, floodFill, komposisiFrame, gabungPikselMode, BLEND_MODES,
} from '../../docs/pixel/mesin.js';
import {
  seleksiKotak, seleksiElips, seleksiLasso, seleksiMagicWand,
  gabungMask, inversiMask, hitungBboxMask, ekstrakTepiMask,
  salinFragmen, hapusAreaMask, tempelFragmen,
  geserBuffer, balikHorizontal, balikVertikal, putar90,
  skalaNearest, rotSprite,
  ubahUkuranKanvas, pangkasKanvas, hitungBboxKonten,
} from '../../docs/pixel/seleksi-transform.js';
import { serialisasiProyek, deserialisasiProyek } from '../../docs/pixel/simpan.js';
import { renderIsiLayer } from '../../docs/pixel/panel-layer.js';
import { hexKeU32, u32KeRgba, rgbaKeU32 } from '../../docs/pixel/warna.js';

const cel = (p, layerId) => p.cels[kunciCel(layerId, p.frame[0].id)];

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Studio Piksel Fase 2 ===');

uji('P2.1a Multi-Layer CRUD: tambah, duplikat, geser urutan, hapus, & batas minimum 1 layer', () => {
  const p = buatProyekBaru({ nama: 'Multi', lebar: 8, tinggi: 8 });
  const merah = hexKeU32('#ff0000');
  const biru = hexKeU32('#0000ff');
  cel(p, p.layer[0].id)[0] = merah;

  const l2 = tambahLayer(p, 'Shading');
  assert.equal(p.layer.length, 2);
  assert.equal(p.layerAktif, 1);
  cel(p, l2.id)[1] = biru;

  const dup = duplikatLayer(p, 1);
  assert.equal(p.layer.length, 3);
  assert.equal(cel(p, dup.id)[1], biru);
  // Pastikan deep copy independen
  cel(p, dup.id)[1] = 0;
  assert.equal(cel(p, l2.id)[1], biru);

  // Geser urutan ke bawah (indeks 0): clipping harus otomatis false
  dup.clipping = true;
  assert.equal(geserUrutanLayer(p, 2, 0), true);
  assert.equal(p.layer[0].id, dup.id);
  assert.equal(p.layer[0].clipping, false);

  // Hapus sampai tersisa 1, lalu pastikan hapus ke-0 ditolak
  assert.equal(hapusLayer(p, 0), true);
  assert.equal(hapusLayer(p, 0), true);
  assert.equal(p.layer.length, 1);
  assert.equal(hapusLayer(p, 0), false);
});

uji('P2.1b 17 Blend Modes (7 dasar + 10 Fase 8) + Merge Down identik dengan komposisiFrame', () => {
  assert.equal(BLEND_MODES.length, 17);
  const dst = rgbaKeU32(200, 100, 50, 255);
  const src = rgbaKeU32(100, 200, 150, 255);

  const mul = u32KeRgba(gabungPikselMode(dst, src, 'multiply'));
  assert.equal(mul.r, Math.round((200 * 100) / 255));
  assert.equal(mul.g, Math.round((100 * 200) / 255));

  const add = u32KeRgba(gabungPikselMode(dst, src, 'add'));
  assert.equal(add.r, 255);
  assert.equal(add.g, 255);
  assert.equal(add.b, 200);

  const drk = u32KeRgba(gabungPikselMode(dst, src, 'darken'));
  assert.equal(drk.r, 100);
  assert.equal(drk.g, 100);
  assert.equal(drk.b, 50);

  const lgt = u32KeRgba(gabungPikselMode(dst, src, 'lighten'));
  assert.equal(lgt.r, 200);
  assert.equal(lgt.g, 200);
  assert.equal(lgt.b, 150);

  // Merge Down harus menghasilkan komposisi yang sama persis
  const p = buatProyekBaru({ lebar: 4, tinggi: 4 });
  cel(p, p.layer[0].id).fill(dst);
  const atas = tambahLayer(p, 'Atas');
  atas.blend = 'multiply';
  atas.opacity = 0.75;
  cel(p, atas.id).fill(src);
  const sebelum = new Uint32Array(komposisiFrame(p, 0));
  assert.equal(gabungKeBawah(p, 1), true);
  assert.equal(p.layer.length, 1);
  const sesudah = komposisiFrame(p, 0);
  assert.deepEqual(Array.from(sesudah), Array.from(sebelum));
});

uji('P2.1c Alpha Lock & Clipping Mask melindungi piksel transparan secara presisi', () => {
  const p = buatProyekBaru({ lebar: 8, tinggi: 8 });
  const c0 = cel(p, p.layer[0].id);
  const dasar = hexKeU32('#38b764');
  const bayangan = hexKeU32('#1a1c2c');
  // Gambar siluet 2×2 di (2..3, 2..3)
  c0[2 * 8 + 2] = dasar; c0[2 * 8 + 3] = dasar;
  c0[3 * 8 + 2] = dasar; c0[3 * 8 + 3] = dasar;

  // Alpha Lock aktif: tulisKuas besar tidak boleh menodai piksel kosong di (0,0) atau (1,1)
  tulisKuas(c0, 8, 8, 2, 2, bayangan, { ukuran: 5, bentuk: 'kotak', alphaLock: true });
  assert.equal(c0[0], 0);
  assert.equal(c0[1 * 8 + 1], 0);
  assert.equal(c0[2 * 8 + 2], bayangan);

  // Clipping Mask di layer 1: isi seluruh layer 1 dengan merah, hanya siluet layer 0 yg tampak!
  const l1 = tambahLayer(p, 'Highlight');
  l1.clipping = true;
  const merah = hexKeU32('#ef7d57');
  cel(p, l1.id).fill(merah);
  const comp = komposisiFrame(p, 0);
  assert.equal(comp[0], 0); // di luar siluet bawah -> tetap transparan!
  assert.equal(comp[2 * 8 + 2], merah); // di dalam siluet bawah -> tampil!
});

uji('P2.1d Structural Undo/Redo untuk Layer & Resize Kanvas', () => {
  const p = buatProyekBaru({ lebar: 8, tinggi: 8 });
  const riw = buatRiwayat();
  const s0 = buatSnapshotStruktur(p);
  tambahLayer(p, 'Layer 2');
  ubahUkuranKanvas(p, 16, 12, { jangkar: 'tl' });
  const s1 = buatSnapshotStruktur(p);
  riw.dorongStruktur(s0, s1);

  assert.equal(p.layer.length, 2);
  assert.equal(p.lebar, 16);
  assert.equal(riw.undo(p), true);
  assert.equal(p.layer.length, 1);
  assert.equal(p.lebar, 8);
  assert.equal(p.tinggi, 8);
  assert.equal(riw.redo(p), true);
  assert.equal(p.layer.length, 2);
  assert.equal(p.lebar, 16);
  assert.equal(p.tinggi, 12);
});

uji('P2.2a 4 Alat Seleksi (Kotak, Elips, Lasso, Magic Wand) + Combinator & Kliping Kuas', () => {
  const mk = seleksiKotak(10, 10, 2, 2, 5, 5);
  const bb = hitungBboxMask(mk, 10, 10);
  assert.deepEqual(bb, { x: 2, y: 2, w: 4, h: 4, jumlah: 16 });
  assert.equal(ekstrakTepiMask(mk, 10, 10).length, 16); // keliling kotak 4×4 = 16 segmen!

  const me = seleksiElips(10, 10, 2, 2, 7, 7);
  assert.equal(me[4 * 10 + 4], 1);
  assert.equal(me[0], 0);

  const ml = seleksiLasso(10, 10, [{ x: 1, y: 1 }, { x: 8, y: 1 }, { x: 8, y: 8 }, { x: 1, y: 8 }]);
  assert.equal(ml[4 * 10 + 4], 1);
  assert.equal(ml[0], 0);

  // Magic Wand: 2 pulau merah terpisah -> menyambung pilih 1 pulau, global pilih 2 pulau
  const bufW = new Uint32Array(10 * 10);
  const merah = hexKeU32('#ff0000');
  bufW[1 * 10 + 1] = merah; bufW[1 * 10 + 2] = merah;
  bufW[8 * 10 + 8] = merah;
  const wandLokal = seleksiMagicWand(bufW, 10, 10, 1, 1, { global: false });
  const wandGlobal = seleksiMagicWand(bufW, 10, 10, 1, 1, { global: true });
  assert.equal(wandLokal[1 * 10 + 1], 1);
  assert.equal(wandLokal[8 * 10 + 8], 0);
  assert.equal(wandGlobal[8 * 10 + 8], 1);

  // Combinator & Inversi
  const gab = gabungMask(mk, seleksiKotak(10, 10, 6, 6, 7, 7), 'tambah');
  assert.equal(gab[2 * 10 + 2], 1);
  assert.equal(gab[6 * 10 + 6], 1);
  const inv = inversiMask(mk);
  assert.equal(inv[2 * 10 + 2], 0);
  assert.equal(inv[0], 1);

  // Kliping kuas & floodFill oleh mask
  const buf = new Uint32Array(10 * 10);
  const biru = hexKeU32('#0088ff');
  tulisKuas(buf, 10, 10, 2, 2, biru, { ukuran: 5, bentuk: 'kotak', mask: mk });
  assert.equal(buf[1 * 10 + 1], 0); // luar seleksi -> terlindungi!
  assert.equal(buf[2 * 10 + 2], biru); // dalam seleksi -> tergambar!
  floodFill(buf, 10, 10, 3, 3, merah, { mask: mk });
  assert.equal(buf[0], 0);
  assert.equal(buf[4 * 10 + 4], merah);
  assert.equal(buf[5 * 10 + 5], 0); // di luar wilayah biru
  floodFill(buf, 10, 10, 5, 5, merah, { mask: mk });
  assert.equal(buf[5 * 10 + 5], merah);
  assert.equal(buf[6 * 10 + 6], 0); // luar seleksi tetap terlindungi!
});

uji('P2.2b Clipboard & Floating Fragment (Salin, Hapus, Geser, Tempel)', () => {
  const buf = new Uint32Array(8 * 8);
  const c1 = hexKeU32('#ffcd75');
  buf[1 * 8 + 1] = c1; buf[1 * 8 + 2] = c1;
  const mask = seleksiKotak(8, 8, 1, 1, 2, 1);
  const frag = salinFragmen(buf, 8, 8, mask);
  assert.equal(frag.w, 2);
  assert.equal(frag.h, 1);
  hapusAreaMask(buf, mask);
  assert.equal(buf[1 * 8 + 1], 0);
  tempelFragmen(buf, 8, 8, frag, 4, 5);
  assert.equal(buf[5 * 8 + 4], c1);
  assert.equal(buf[5 * 8 + 5], c1);
});

uji('P2.3a Transformasi Tajam: Geser, Balik H/V, Putar 90°, Skala Nearest, & RotSprite Bebas Blur', () => {
  const a = hexKeU32('#ef7d57');
  const b = hexKeU32('#41a6f6');
  const buf = new Uint32Array(4 * 4);
  buf[0] = a; buf[1] = b; buf[4] = a;

  const fh = balikHorizontal(buf, 4, 4);
  assert.equal(fh[3], a);
  assert.equal(fh[2], b);

  const fv = balikVertikal(buf, 4, 4);
  assert.equal(fv[3 * 4 + 0], a);

  // 4× putar 90° CW harus kembali identik!
  let cur = { data: buf, w: 4, h: 4 };
  for (let i = 0; i < 4; i++) cur = putar90(cur.data, cur.w, cur.h, true);
  assert.deepEqual(Array.from(cur.data), Array.from(buf));

  // Geser 1px Nudge
  const sh = geserBuffer(buf, 4, 4, 1, 1);
  assert.equal(sh[1 * 4 + 1], a);
  assert.equal(sh[0], 0);

  // RotSprite 35°: semua piksel hasil HARUS murni berasal dari palet {0, a, b} (0 blur!)
  const rot = rotSprite(buf, 4, 4, 35, { pertahankanUkuran: true });
  assert.equal(rot.w, 4);
  assert.equal(rot.h, 4);
  let jumlahNonKosong = 0;
  for (let i = 0; i < rot.data.length; i++) {
    const v = rot.data[i];
    assert.ok(v === 0 || v === a || v === b, 'RotSprite tidak boleh menghasilkan warna blur/interpolasi');
    if (v !== 0) jumlahNonKosong++;
  }
  assert.ok(jumlahNonKosong > 0);

  // Skala Nearest 2×
  const sc2 = skalaNearest(buf, 4, 4, 8, 8);
  assert.equal(sc2.w, 8);
  assert.equal(sc2.h, 8);
  assert.equal(sc2.data[0], a);
  assert.equal(sc2.data[1], a);
  assert.equal(sc2.data[2], b);
});

uji('P2.3b Resize Kanvas (9 Jangkar & Rescale), Crop, & Auto-Trim Multi-Layer', () => {
  const p = buatProyekBaru({ lebar: 12, tinggi: 12 });
  const c0 = cel(p, p.layer[0].id);
  const warna = hexKeU32('#a7f070');
  c0[3 * 12 + 2] = warna;
  c0[6 * 12 + 6] = warna;

  // Auto-Trim ke bbox (2..6, 3..6) => 5×4
  const bb = hitungBboxKonten(p);
  assert.deepEqual(bb, { x: 2, y: 3, w: 5, h: 4 });
  assert.equal(pangkasKanvas(p, bb), true);
  assert.equal(p.lebar, 5);
  assert.equal(p.tinggi, 4);
  assert.equal(cel(p, p.layer[0].id)[0], warna);

  // Perbesar kanvas ke 9×8 dengan jangkar tengah (mc -> offset +2, +2)
  assert.equal(ubahUkuranKanvas(p, 9, 8, { jangkar: 'mc', skalaKonten: false }), true);
  assert.equal(p.lebar, 9);
  assert.equal(p.tinggi, 8);
  assert.equal(cel(p, p.layer[0].id)[2 * 9 + 2], warna);

  // Rescale Nearest ke 18×16 (2×)
  assert.equal(ubahUkuranKanvas(p, 18, 16, { skalaKonten: true }), true);
  assert.equal(p.lebar, 18);
  assert.equal(cel(p, p.layer[0].id)[4 * 18 + 4], warna);
});

uji('P2.4 Kompatibilitas Serialisasi Fase 1 + Render Panel Layer 100% SVG', () => {
  const p = buatProyekBaru({ nama: 'Lama', lebar: 8, tinggi: 8 });
  const ser = serialisasiProyek(p);
  delete ser.layer[0].alphaLock;
  delete ser.layer[0].clipping;
  const pulih = deserialisasiProyek(ser);
  assert.equal(pulih.layer[0].alphaLock, false);
  assert.equal(pulih.layer[0].clipping, false);

  const lEfek = tambahLayer(pulih, 'Efek');
  lEfek.blend = 'overlay';
  lEfek.clipping = true;
  const html = renderIsiLayer(pulih);
  assert.ok(html.includes('px-lyr-row'));
  assert.ok(html.includes('data-px-l-blend'));
  assert.ok(html.includes('#i-plus'));
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(html), 'Panel Layer wajib 100% ikon SVG, 0 emoji');
});

console.log(`\nSemua ${lulus}/9 uji Studio Piksel Fase 2 LULUS!`);
