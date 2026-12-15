import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');

const mesin = await import('../../docs/pixel/mesin.js');
const gamedev = await import('../../docs/pixel/gamedev.js');
const alatLanjut = await import('../../docs/pixel/alat-lanjut.js');
const panelLayer = await import('../../docs/pixel/panel-layer.js');
const panelFase8 = await import('../../docs/pixel/panel-fase8.js');
const simpan = await import('../../docs/pixel/simpan.js');
const eksporIndustri = await import('../../docs/pixel/ekspor-industri.js');
const warna = await import('../../docs/pixel/warna.js');

const rgba = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
const getR = u => u & 255;
const getG = u => (u >>> 8) & 255;
const getB = u => (u >>> 16) & 255;
const getA = u => (u >>> 24) & 255;
const lum = u => 0.2126 * getR(u) + 0.7152 * getG(u) + 0.0722 * getB(u);

let lulus = 0;
function uji(nama, fn) {
  try {
    fn();
    console.log(`PASS  ${nama}`);
    lulus++;
  } catch (e) {
    console.error(`FAIL  ${nama}`);
    console.error(e);
    process.exitCode = 1;
  }
}

uji('P8.1 Auto-Shading 360° & Height Map + Palette Lock + Mask', () => {
  const w = 16, h = 16;
  const buf = new Uint32Array(w * h);
  for (let y = 3; y <= 12; y++) {
    for (let x = 3; x <= 12; x++) {
      buf[y * w + x] = rgba(120, 140, 180, 255);
    }
  }
  const hm = gamedev.bangunHeightMap(buf, w, h);
  assert.equal(hm[0], 0, 'Transparan wajib height 0');
  assert.ok(hm[8 * w + 8] > hm[3 * w + 3], 'Bagian tengah siluet lebih tinggi dari tepi');

  const k1 = buf.slice();
  const n1 = gamedev.efekAutoShading(k1, w, h, { sudutDerajat: 0, elevasi: 45, kekuatan: 0.7, hueShift: true });
  assert.ok(n1 > 0);
  assert.equal(getA(k1[0]), 0, 'Latar transparan tidak boleh terwarnai');
  assert.ok(lum(k1[8 * w + 12]) > lum(k1[8 * w + 3]), 'Sudut 0° menerangi sisi kanan');

  const k2 = buf.slice();
  gamedev.efekAutoShading(k2, w, h, { sudutDerajat: 180, elevasi: 45, kekuatan: 0.7, hueShift: false });
  assert.ok(lum(k2[8 * w + 3]) > lum(k2[8 * w + 12]), 'Sudut 180° menerangi sisi kiri');

  const pal = [rgba(30, 30, 50), rgba(100, 120, 160), rgba(220, 230, 250)];
  const kPal = buf.slice();
  gamedev.efekAutoShading(kPal, w, h, { sudutDerajat: 225, paletU32: pal });
  for (let i = 0; i < kPal.length; i++) {
    if (getA(kPal[i]) > 0) assert.ok(pal.includes(kPal[i]), `Piksel ${i} keluar palet`);
  }

  const mask = new Uint8Array(w * h);
  mask[8 * w + 8] = 1;
  const kMask = buf.slice();
  const nMask = gamedev.efekAutoShading(kMask, w, h, { sudutDerajat: 45, mask });
  assert.ok(nMask <= 1);
  assert.equal(kMask[3 * w + 3], buf[3 * w + 3], 'Piksel di luar mask tidak berubah');
});

uji('P8.2 Normal/Height/Emission/Specular Maps + Relight + 8-Dir Palette', () => {
  const w = 16, h = 16;
  const buf = new Uint32Array(w * h);
  for (let y = 3; y <= 12; y++) {
    for (let x = 3; x <= 12; x++) {
      const bright = x > 8 && y > 8;
      buf[y * w + x] = bright ? rgba(250, 240, 200) : rgba(90, 100, 120);
    }
  }
  const nMap = gamedev.hasilkanNormalMap(buf, w, h, { kekuatan: 3 });
  assert.equal(getA(nMap[0]), 0);
  // Flat interior facing +Z => blue channel high
  assert.ok(getB(nMap[7 * w + 7]) >= 220, `Interior Z normal tinggi, dapat ${getB(nMap[7 * w + 7])}`);
  // Left bevel edge tilts left => R < 128; Right bevel edge tilts right => R > 128
  assert.ok(getR(nMap[7 * w + 3]) < 128, 'Tepi kiri menghadap kiri (R<128)');
  assert.ok(getR(nMap[7 * w + 12]) > 128, 'Tepi kanan menghadap kanan (R>128)');

  const nInv = gamedev.hasilkanNormalMap(buf, w, h, { kekuatan: 3, invertY: true });
  const gTopNormal = getG(nMap[3 * w + 7]);
  const gTopInv = getG(nInv[3 * w + 7]);
  assert.notEqual(gTopNormal, gTopInv, 'invertY membalik arah kanal G');

  const hMap = gamedev.hasilkanHeightMap(buf, w, h);
  assert.equal(getA(hMap[0]), 0);
  assert.ok(getR(hMap[8 * w + 8]) > getR(hMap[3 * w + 3]));

  const eMap = gamedev.hasilkanEmissionMap(buf, w, h, { ambang: 200 });
  assert.equal(getR(eMap[4 * w + 4]), 0, 'Area gelap tidak memancar');
  assert.ok(getR(eMap[10 * w + 10]) > 200, 'Area terang memancar');

  const sMap = gamedev.hasilkanSpecularMap(buf, w, h);
  assert.ok(getR(sMap[10 * w + 10]) > getR(sMap[4 * w + 4]));

  const lit = gamedev.pratinjauCahayaNormal(buf, nMap, w, h, { sudutDerajat: 0, elevasi: 35 });
  assert.equal(lit.length, w * h);
  assert.equal(getA(lit[0]), 0);
  assert.equal(gamedev.NORMAL_8_ARAH.length, 9, '8 arah + netral tengah (•)');
});

uji('P8.3 Seamless Tile Offset/Blend & Autotile 16 / 47 Blob Atlas', () => {
  const w = 8, h = 8;
  const buf = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      buf[y * w + x] = x < 4 ? rgba(220, 80, 60) : rgba(40, 120, 200);
    }
  }
  const twice = buf.slice();
  gamedev.offsetSeamless(twice, w, h);
  assert.notDeepEqual(twice, buf);
  gamedev.offsetSeamless(twice, w, h);
  assert.deepEqual(twice, buf, 'Offset W/2, H/2 dua kali kembali ke asli');

  const blended = buf.slice();
  const diffSebelum = Math.abs(getR(blended[4 * w + 0]) - getR(blended[4 * w + (w - 1)]));
  const nB = gamedev.blendingTepiSeamless(blended, w, h, { lebarTepi: 2, dither: false });
  assert.ok(nB > 0);
  const diffSesudah = Math.abs(getR(blended[4 * w + 0]) - getR(blended[4 * w + (w - 1)]));
  assert.ok(diffSesudah < diffSebelum, 'Seamless blend mengurangi lonjakan warna tepi');

  const a16 = gamedev.hasilkanAutotile16(buf, w, h, { warnaTepi: rgba(10, 10, 20), tebalTepi: 1 });
  assert.equal(a16.jumlah, 16);
  assert.equal(a16.width, w * 4);
  assert.equal(a16.height, h * 4);
  assert.equal(a16.data.length, a16.width * a16.height);

  const a47 = gamedev.hasilkanAutotile47(buf, w, h, { warnaTepi: rgba(10, 10, 20), tebalTepi: 1 });
  assert.equal(a47.jumlah, 47);
  assert.equal(a47.width, w * 8);
  assert.equal(a47.height, h * 6);
  assert.equal(a47.data.length, a47.width * a47.height);
  assert.equal(gamedev.BLOB47_MASKS.length, 47);
});

uji('P8.4 Smart Bucket, Pattern Fill, Bézier, Spray, Smudge, Lazy Mouse & Iso Shapes', () => {
  const w = 12, h = 12;
  const line = new Uint32Array(w * h);
  // Box with 1px gap on right wall at (9, 5)
  for (let i = 2; i <= 9; i++) {
    line[2 * w + i] = rgba(0, 0, 0);
    line[9 * w + i] = rgba(0, 0, 0);
    line[i * w + 2] = rgba(0, 0, 0);
    if (i !== 5) line[i * w + 9] = rgba(0, 0, 0);
  }
  const fillGap = line.slice();
  alatLanjut.floodFillCerdas(line, fillGap, w, h, 5, 5, rgba(255, 0, 0), { tutupCelah: true, patternId: 'solid' });
  assert.equal(fillGap[5 * w + 5], rgba(255, 0, 0), 'Bagian dalam terisi');
  assert.equal(fillGap[0], 0, 'Gap-closing mencegah bocor keluar kotak');

  // Reference layer fill into empty target layer with Brick pattern + Fill Behind
  const dst = new Uint32Array(w * h);
  dst[4 * w + 4] = rgba(0, 255, 0);
  const nRef = alatLanjut.floodFillCerdas(line, dst, w, h, 5, 5, rgba(0, 0, 255), {
    tutupCelah: true, fillBehind: true, patternId: 'bata', warnaKedua: rgba(255, 255, 255),
  });
  assert.ok(nRef > 0);
  assert.equal(dst[4 * w + 4], rgba(0, 255, 0), 'Fill-Behind tidak menimpa piksel eksisting');
  assert.equal(dst[0], 0, 'Batas Reference Layer menghentikan cat');

  const qPts = alatLanjut.titikBezierKuadrat([0, 10], [5, 0], [10, 10], { pixelPerfect: true });
  assert.ok(qPts.length >= 10);
  const cPts = alatLanjut.titikBezierKubik([0, 10], [3, 0], [7, 20], [10, 10], { pixelPerfect: true });
  assert.ok(cPts.length >= 10);

  const sprBuf = new Uint32Array(w * h);
  const rng = alatLanjut.buatRng(12345);
  const sprN = alatLanjut.tulisKuasSpray(sprBuf, w, h, 6, 6, rgba(255, 200, 0), { radius: 4, kepadatan: 0.4, rng });
  assert.ok(sprN > 0);

  const smgBuf = new Uint32Array(w * h);
  smgBuf.fill(rgba(20, 20, 20));
  const smgN = alatLanjut.tulisKuasSmudge(smgBuf, w, h, 6, 6, rgba(240, 240, 240), { ukuran: 2, kekuatan: 0.6, dither: false });
  assert.ok(smgN > 0);
  assert.ok(getR(smgBuf[6 * w + 6]) > 20);

  const lzStay = alatLanjut.hitungLazyMouse({ x: 5, y: 5 }, { x: 7, y: 5 }, 4);
  assert.deepEqual(lzStay, { x: 5, y: 5 }, 'Di dalam radius, kuas diam');
  const lzPull = alatLanjut.hitungLazyMouse({ x: 5, y: 5 }, { x: 15, y: 5 }, 4);
  assert.ok(lzPull.x > 5 && lzPull.x < 15, 'Di luar radius, kuas tertarik tali');

  for (const jenis of ['kubus-iso', 'tangga-iso', 'bintang', 'gear', 'kapsul']) {
    const pts = alatLanjut.titikBentukGeometri(jenis, 0, 0, 15, 15, { isi: jenis === 'kapsul' });
    assert.ok(pts.length > 5, `Bentuk ${jenis} harus menghasilkan titik`);
  }
});

uji('P8.5 Blend Modes (17), Groups, Adjustments, Live FX, Merge Bake & Deep Snapshot', () => {
  assert.equal(mesin.BLEND_MODES.length, 17);
  const bawah = rgba(80, 120, 200);
  const atas = rgba(220, 90, 60);
  for (const bm of mesin.BLEND_MODES) {
    const out = mesin.gabungPikselMode(bawah, atas, bm.id);
    assert.equal(getA(out), 255, `Blend ${bm.id} menghasilkan alpha 255`);
  }
  assert.notEqual(
    mesin.gabungPikselMode(bawah, atas, 'hue'),
    mesin.gabungPikselMode(bawah, atas, 'normal'),
    'Blend HSL hue berbeda dari normal'
  );
  assert.notEqual(
    mesin.gabungPikselMode(bawah, atas, 'difference'),
    mesin.gabungPikselMode(bawah, atas, 'normal'),
    'Blend difference berbeda dari normal'
  );

  const p = mesin.buatProyekBaru({ lebar: 12, tinggi: 12, nama: 'Uji F8' });
  const l0 = p.layer[0];
  l0.isReference = true;
  const f0 = p.frame[0];
  const k0 = mesin.kunciCel(l0.id, f0.id);
  p.cels[k0] = new Uint32Array(12 * 12);
  p.cels[k0][6 * 12 + 6] = rgba(200, 80, 40);

  const refBuf = mesin.ambilBufferReferensi(p);
  assert.equal(refBuf[6 * 12 + 6], rgba(200, 80, 40));

  // Snapshot deep-clone safety
  l0.fx = { outline: { warna: '#ffffff', arah: 4 } };
  const snap = mesin.buatSnapshotStruktur(p);
  l0.fx.outline.warna = '#000000';
  assert.equal(snap.layer[0].fx.outline.warna, '#ffffff', 'Snapshot wajib deep-clone fx');

  // Non-destructive outline FX in komposisiFrame
  l0.fx = { outline: { warna: '#00ff00', arah: 4 } };
  const kOut = mesin.komposisiFrame(p, 0);
  assert.equal(kOut[6 * 12 + 5], rgba(0, 255, 0), 'Outline live merender piksel tetangga hijau');

  // Non-destructive Adjustment layer (grayscale)
  const grp = mesin.tambahGroupLayer(p, 'Karakter');
  assert.equal(grp.jenis, 'group');
  l0.groupId = grp.id;
  const adj = mesin.tambahAdjustmentLayer(p, { jenis: 'grayscale', nilai: 100 });
  assert.equal(adj.jenis, 'adjust');
  const kAdj = mesin.komposisiFrame(p, 0);
  assert.equal(getR(kAdj[6 * 12 + 6]), getG(kAdj[6 * 12 + 6]), 'Adjustment grayscale menyamakan R=G');
  assert.equal(getG(kAdj[6 * 12 + 6]), getB(kAdj[6 * 12 + 6]), 'Adjustment grayscale menyamakan G=B');

  // Duplicate non-pixel skips cels; hapusLayer group unparents children
  const grpDup = mesin.duplikatLayer(p, p.layer.findIndex(l => l.id === grp.id));
  assert.equal(grpDup.jenis, 'group');
  mesin.hapusLayer(p, p.layer.findIndex(l => l.id === grp.id));
  assert.equal(l0.groupId, null, 'Menghapus grup melepas groupId child');

  // gabungKeBawah guards non-pixel & bakes FX from upper pixel layer
  const p2 = mesin.buatProyekBaru({ lebar: 8, tinggi: 8, nama: 'MergeFX' });
  const baseL = p2.layer[0];
  const topL = mesin.tambahLayer(p2, 'TopFX');
  const f = p2.frame[0];
  p2.cels[mesin.kunciCel(baseL.id, f.id)] = new Uint32Array(64);
  const topBuf = new Uint32Array(64);
  topBuf[3 * 8 + 3] = rgba(255, 0, 0);
  p2.cels[mesin.kunciCel(topL.id, f.id)] = topBuf;
  topL.fx = { outline: { warna: '#00ffff', arah: 4 } };
  assert.equal(mesin.gabungKeBawah(p2, 1), true);
  assert.equal(p2.cels[mesin.kunciCel(baseL.id, f.id)][3 * 8 + 2], rgba(0, 255, 255), 'Merge Down wajib membekukan FX outline');

  // Guard merge down onto group/adjust
  const p3 = mesin.buatProyekBaru({ lebar: 8, tinggi: 8, nama: 'GuardMerge' });
  mesin.tambahAdjustmentLayer(p3, { jenis: 'invert' });
  assert.equal(mesin.gabungKeBawah(p3, 1), false, 'Adjustment layer tidak bisa digabung ke bawah');

  // Serialization round-trip preserves Fase 8 fields (simpan.js + .harapx)
  const ser = simpan.serialisasiProyek(p);
  const des = simpan.deserialisasiProyek(ser);
  assert.equal(des.layer[0].isReference, true);
  assert.equal(des.layer[0].fx.outline.warna, '#00ff00');
  assert.equal(des.layer.some(l => l.jenis === 'adjust' && l.adjust?.jenis === 'grayscale'), true);

  const hx = eksporIndustri.serialisasiHarapx(p);
  const hxDes = eksporIndustri.deserialisasiHarapx(hx);
  assert.equal(hxDes.layer[0].isReference, true);
  assert.equal(hxDes.layer[0].fx.outline.warna, '#00ff00');
});

uji('P8.6 Auto Background Removal (Edge-Flood + Interior Preservation)', () => {
  const w = 12, h = 12;
  const buf = new Uint32Array(w * h);
  buf.fill(rgba(240, 240, 245)); // uniform bg
  for (let y = 3; y <= 8; y++) {
    for (let x = 3; x <= 8; x++) {
      buf[y * w + x] = rgba(30, 30, 40); // dark square border
    }
  }
  buf[5 * w + 5] = rgba(240, 240, 245); // isolated white eye inside dark square
  const n = gamedev.hapusLatarOtomatis(buf, w, h, { toleransi: 15, deFringe: true });
  assert.ok(n > 40);
  assert.equal(getA(buf[0]), 0, 'Sudut latar terhapus');
  assert.equal(getA(buf[5 * w + 5]), 255, 'Warna putih di dalam karakter aman');
});

uji('Render UI panel-layer.js & panel-fase8.js (4 Tab + No undefined/NaN)', () => {
  const p = mesin.buatProyekBaru({ lebar: 16, tinggi: 16, nama: 'UI Test' });
  p.layer[0].isReference = true;
  p.layer[0].fx = { outline: { warna: '#000000', arah: 4 } };
  const grp = mesin.tambahGroupLayer(p, 'Grup A');
  p.layer[0].groupId = grp.id;
  mesin.tambahAdjustmentLayer(p, { jenis: 'hue', nilai: 30, gamma: 1.15 });

  const htmlAdj = panelLayer.renderIsiLayer(p);
  assert.ok(htmlAdj.includes('data-px-l-act="tambah-grup"'));
  assert.ok(htmlAdj.includes('data-px-l-act="tambah-adj"'));
  assert.ok(htmlAdj.includes('data-px-l-adj-jenis'));
  assert.ok(!htmlAdj.includes('undefined') && !htmlAdj.includes('NaN'));

  p.layerAktif = 0; // pilih layer pixel agar pill FX & Ref tampil
  const htmlLayer = panelLayer.renderIsiLayer(p);
  assert.ok(htmlLayer.includes('data-px-l-fx="outline"'));
  assert.ok(!htmlLayer.includes('undefined') && !htmlLayer.includes('NaN'));

  const opsi = {
    liveLightAktif: false, guideThirds: true, guideGolden: false,
    guideAnatomi: false, guideSafe: false, guidePersp: 2, normalArahIdx: 4,
  };
  const st = {
    tab: 'relight', sudut: 225, elevasi: 45, kekuatan: 58, hueShift: true,
    dither: false, kunciPalet: false, pbrView: 'lit', normalStr: 2.6,
    emisThr: 185, invertY: false, tileBlendW: 4, tileDither: false,
    autoMode: '47', autoTepiHex: '#1a1c2c', autoTebal: 2, bgTol: 18, bgDeFringe: true,
  };
  for (const tab of ['relight', 'pbr', 'tile', 'guide']) {
    st.tab = tab;
    const html = panelFase8.renderModalGameDev(p, opsi, st);
    assert.ok(html.includes(`data-px-f8-tab="${tab}"`), `Tab ${tab} tampil`);
    assert.ok(!html.includes('undefined') && !html.includes('NaN') && !html.includes('[object Object]'), `Tab ${tab} bersih dari bocor string`);
  }
});

uji('Audit Statis Keterhubungan data-px-f8/l/bez & IDs', () => {
  const p8 = fs.readFileSync(path.join(root, 'docs/pixel/panel-fase8.js'), 'utf8');
  const pl = fs.readFileSync(path.join(root, 'docs/pixel/panel-layer.js'), 'utf8');
  const ly = fs.readFileSync(path.join(root, 'docs/pixel/layar.js'), 'utf8');
  const attrs = [...new Set([...(p8 + pl).matchAll(/data-px-(?:f8|l|bez)-[a-z0-9-]+/g)].map(m => m[0]))];
  const deadAttrs = attrs.filter(a => !ly.includes(a));
  assert.deepEqual(deadAttrs, [], `Ada data-attr mati: ${deadAttrs.join(', ')}`);
  const ids = [...new Set([...p8.matchAll(/id="(px-f8-[a-z0-9-]+)"/g)].map(m => m[1]))];
  const deadIds = ids.filter(id => !ly.includes(id));
  assert.deepEqual(deadIds, [], `Ada ID mati: ${deadIds.join(', ')}`);
  assert.equal(typeof warna.u32KeHex, 'function');
});

console.log(`\nStudio Piksel Fase 8: ${lulus} pengujian lulus.`);
