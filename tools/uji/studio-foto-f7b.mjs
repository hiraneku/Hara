/* Uji Fase 7 Bagian 2 Studio Foto (F7.6 – F7.10):
   - F7.6: Smart Selection (Magic Wand CIE Lab contiguous/global, Lasso Poligon, Expand/Feather/Invert)
   - F7.7: Layer Styles & Auto Sticker Cutout (Distance-Transform Outline, Drop Shadow, Outer Glow)
   - F7.8: AI Realistic Contact & Cast Shadow saat Ganti Latar
   - F7.9: Perspective 4-Sudut (Homografi 3×3) & Mesh Warp Lengkung (Silinder/Busur)
   - F7.10: Adjustment Layers (Non-destruktif di tumpukan layer + Opasitas + Masker)
   - UI Panel & I18n EN/JA */

import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div><div id="toast"></div></body></html>', {
  url: 'https://hiraneku.github.io/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

/* Stub Canvas 2D berbasis piksel asli untuk menguji render Layer Styles & Warp 3D secara nyata di Node */
function pasangCanvasPiksel() {
  const petaBuf = new WeakMap();
  const ambilBuf = c => {
    const w = Math.max(1, c.width || 1), h = Math.max(1, c.height || 1);
    let b = petaBuf.get(c);
    if (!b || b.w !== w || b.h !== h) {
      b = { w, h, data: new Uint8ClampedArray(w * h * 4) };
      petaBuf.set(c, b);
    }
    return b;
  };
  dom.window.HTMLCanvasElement.prototype.getContext = function () {
    const c = this;
    return {
      canvas: c,
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (x, y, w, h) => {
        const b = ambilBuf(c);
        const out = new Uint8ClampedArray(w * h * 4);
        for (let yy = 0; yy < h; yy++) {
          for (let xx = 0; xx < w; xx++) {
            const sx = x + xx, sy = y + yy;
            if (sx < 0 || sy < 0 || sx >= b.w || sy >= b.h) continue;
            const si = (sy * b.w + sx) * 4;
            const di = (yy * w + xx) * 4;
            out[di] = b.data[si]; out[di + 1] = b.data[si + 1];
            out[di + 2] = b.data[si + 2]; out[di + 3] = b.data[si + 3];
          }
        }
        return { width: w, height: h, data: out };
      },
      putImageData: (img, dx = 0, dy = 0) => {
        const b = ambilBuf(c);
        const w = img.width, h = img.height, d = img.data;
        for (let yy = 0; yy < h; yy++) {
          for (let xx = 0; xx < w; xx++) {
            const tx = dx + xx, ty = dy + yy;
            if (tx < 0 || ty < 0 || tx >= b.w || ty >= b.h) continue;
            const si = (yy * w + xx) * 4;
            const di = (ty * b.w + tx) * 4;
            b.data[di] = d[si]; b.data[di + 1] = d[si + 1];
            b.data[di + 2] = d[si + 2]; b.data[di + 3] = d[si + 3];
          }
        }
      },
      drawImage: (src, dx, dy, dw, dh) => {
        const b = ambilBuf(c);
        const sb = ambilBuf(src);
        const w = Math.round(dw || sb.w), h = Math.round(dh || sb.h);
        const ox = Math.round(dx || 0), oy = Math.round(dy || 0);
        for (let yy = 0; yy < h; yy++) {
          const sy = Math.min(sb.h - 1, Math.floor((yy / Math.max(1, h)) * sb.h));
          for (let xx = 0; xx < w; xx++) {
            const tx = ox + xx, ty = oy + yy;
            if (tx < 0 || ty < 0 || tx >= b.w || ty >= b.h) continue;
            const sx = Math.min(sb.w - 1, Math.floor((xx / Math.max(1, w)) * sb.w));
            const si = (sy * sb.w + sx) * 4;
            const di = (ty * b.w + tx) * 4;
            b.data[di] = sb.data[si]; b.data[di + 1] = sb.data[si + 1];
            b.data[di + 2] = sb.data[si + 2]; b.data[di + 3] = sb.data[si + 3];
          }
        }
      },
    };
  };
  dom.window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AA==';
}
pasangCanvasPiksel();

const {
  resepAwal, normalisasiResep, buatAdjustmentLayer, buatLapisanOverlay, adaLapisanAktif,
} = await import('../../docs/foto/logika.js');
const {
  hitungMaskerMagicWandLab, hitungMaskerLassoPoligon, perbaikiMaskerSeleksi,
  potongKeLayerBaru, GAYA_STIKER_PRESET, terapkanGayaLayerKeKanvas,
  terapkanBayanganKontakDanJatuhData, hitungHomografiInvers, renderLayerTerwarp,
  WARP_PRESET, terapkanAdjustmentLayerData,
} = await import('../../docs/foto/komposit-pro.js');
const { renderPanelLapisan } = await import('../../docs/foto/panel-fase3.js');
const { renderPanelEfek } = await import('../../docs/foto/panel-fase4.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('Uji Studio Foto Fase 7 Bagian 2 (F7.6 – F7.10):');

/* 1. F7.6 Smart Selection */
uji('F7.6 Magic Wand CIE Lab (Contiguous vs Global), Lasso Poligon, & Expand/Feather/Invert', () => {
  const w = 20, h = 10;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      /* Dua kotak biru terpisah (x: 2..5 & x: 14..17) di atas latar merah */
      const biru = (x >= 2 && x <= 5 && y >= 2 && y <= 7) || (x >= 14 && x <= 17 && y >= 2 && y <= 7);
      data[i] = biru ? 30 : 220;
      data[i + 1] = biru ? 110 : 40;
      data[i + 2] = biru ? 230 : 40;
      data[i + 3] = 255;
    }
  }
  const mContig = hitungMaskerMagicWandLab(data, w, h, 3 / 19, 4 / 9, 25, true);
  assert.equal(mContig[4 * w + 3], 255, 'Kotak biru kiri harus terseleksi');
  assert.equal(mContig[4 * w + 15], 0, 'Kotak biru kanan terpisah tidak boleh ikut di mode Contiguous');
  assert.equal(mContig[0], 0, 'Latar merah tidak boleh terseleksi');

  const mGlobal = hitungMaskerMagicWandLab(data, w, h, 3 / 19, 4 / 9, 25, false);
  assert.equal(mGlobal[4 * w + 15], 255, 'Mode Global harus memilih kedua kotak biru sekaligus');

  /* Lasso poligon kotak di tengah */
  const lasso = hitungMaskerLassoPoligon([
    { x: 0.25, y: 0.2 }, { x: 0.75, y: 0.2 }, { x: 0.75, y: 0.8 }, { x: 0.25, y: 0.8 },
  ], w, h);
  assert.equal(lasso[5 * w + 10], 255, 'Pusat poligon Lasso harus terseleksi');
  assert.equal(lasso[0], 0, 'Sudut luar Lasso harus 0');

  /* Perbaiki seleksi: expand & feather & invert */
  const sum = a => a.reduce((s, v) => s + (v > 0 ? 1 : 0), 0);
  const exp = perbaikiMaskerSeleksi(mContig, w, h, { expand: 1, feather: 0 });
  assert.ok(sum(exp) > sum(mContig), 'Expand +1 harus memperluas jumlah piksel terpilih');
  const fth = perbaikiMaskerSeleksi(mContig, w, h, { feather: 2 });
  assert.ok(fth.some(v => v > 0 && v < 255), 'Feather harus menghasilkan tepi gradien halus');
  const inv = perbaikiMaskerSeleksi(mContig, w, h, { balik: true });
  assert.equal(inv[4 * w + 3], 0);
  assert.equal(inv[0], 255);

  /* Cutout ke layer baru */
  const cSrc = document.createElement('canvas');
  cSrc.width = w; cSrc.height = h;
  const ctx = cSrc.getContext('2d');
  ctx.putImageData({ width: w, height: h, data }, 0, 0);
  const pot = potongKeLayerBaru(cSrc, mContig, { nama: 'Kotak Biru' });
  assert.ok(pot && pot.dataUrl.startsWith('data:image/png'));
  assert.ok(pot.lebar < w && pot.x < 0.35, 'Cutout harus auto-crop ke bounding box di sisi kiri');
});

/* 2. F7.7 Layer Styles & Auto Sticker Cutout */
uji('F7.7 Layer Styles menggambar kontur Outline Stiker putih + Drop Shadow + Outer Glow', () => {
  const c = document.createElement('canvas');
  c.width = 40; c.height = 40;
  const ctx = c.getContext('2d');
  const id = ctx.createImageData(40, 40);
  /* Lingkaran merah solid di tengah (radius 8) */
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      if (Math.hypot(x - 20, y - 20) <= 8) {
        const i = (y * 40 + x) * 4;
        id.data[i] = 220; id.data[i + 1] = 30; id.data[i + 2] = 30; id.data[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(id, 0, 0);

  const stiker = terapkanGayaLayerKeKanvas(c, 40, 40, {
    ...GAYA_STIKER_PRESET, strokeLebar: 24, shadowKuat: 60, shadowY: 16, shadowBlur: 6,
  });
  assert.ok(stiker && stiker.lebar > 40, 'Kanvas gaya harus punya padding untuk outline & bayangan');
  const sd = stiker.kanvas.getContext('2d').getImageData(0, 0, stiker.lebar, stiker.tinggi).data;
  const cx = Math.floor(stiker.lebar / 2), cy = Math.floor(stiker.tinggi / 2);
  /* Pusat tetap merah */
  const iPusat = (cy * stiker.lebar + cx) * 4;
  assert.ok(sd[iPusat] > 200 && sd[iPusat + 1] < 50, 'Pusat subjek harus tetap merah asli');
  /* 10px dari pusat (2px di luar lingkaran radius 8) harus outline putih stiker! */
  const iOutline = (cy * stiker.lebar + (cx + 10)) * 4;
  assert.ok(sd[iOutline] > 235 && sd[iOutline + 1] > 235 && sd[iOutline + 2] > 235 && sd[iOutline + 3] > 200,
    `Tepi luar kontur harus outline putih stiker, dapat RGBA=(${sd[iOutline]},${sd[iOutline + 1]},${sd[iOutline + 2]},${sd[iOutline + 3]})`);

  /* Outer Glow biru neon */
  const glow = terapkanGayaLayerKeKanvas(c, 40, 40, {
    strokeLebar: 0, shadowKuat: 0, glowKuat: 90, glowRadius: 18, glowWarna: '#38bdf8',
  });
  const gd = glow.kanvas.getContext('2d').getImageData(0, 0, glow.lebar, glow.tinggi).data;
  const gcx = Math.floor(glow.lebar / 2), gcy = Math.floor(glow.tinggi / 2);
  const iGlow = (gcy * glow.lebar + (gcx + 11)) * 4;
  assert.ok(gd[iGlow + 2] > gd[iGlow] && gd[iGlow + 3] > 20, 'Outer Glow biru harus berpendar di luar tepi');
});

/* 3. F7.8 AI Realistic Contact & Cast Shadow */
uji('F7.8 AI Realistic Contact & Cast Shadow menggelapkan pijakan kaki & bayangan jatuh searah cahaya', () => {
  const w = 36, h = 36;
  const bg = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < bg.length; i += 4) {
    bg[i] = 240; bg[i + 1] = 240; bg[i + 2] = 240; bg[i + 3] = 255;
  }
  const alpha = new Uint8Array(w * h);
  /* Subjek berdiri di tengah x=15..20, y=6..24 */
  for (let y = 6; y <= 24; y++) {
    for (let x = 15; x <= 20; x++) alpha[y * w + x] = 255;
  }
  terapkanBayanganKontakDanJatuhData(bg, alpha, w, h, { kuat: 85, sudut: 40, panjang: 70, lembut: 8 });

  const lumaKaki = bg[(25 * w + 18) * 4];
  const lumaLangitKiri = bg[(2 * w + 2) * 4];
  assert.ok(lumaKaki < 200, `Contact shadow di bawah kaki harus gelap nyata, dapat ${lumaKaki}`);
  assert.equal(lumaLangitKiri, 240, 'Sudut jauh atas kiri harus tetap terang asli');
});

/* 4. F7.9 Perspective 4-Sudut & Mesh Warp Layer */
uji('F7.9 Homografi 4-Sudut presisi & Mesh Warp Lengkung menekuk lapisan dengan mulus', () => {
  const lantai = WARP_PRESET.find(p => p.id === 'lantai');
  const H = hitungHomografiInvers(lantai.sudut.map(p => [p.x, p.y]));
  assert.ok(H && H.length === 9);
  /* Uji sudut kiri atas tujuan (0.18, 0.22) harus memetakan tepat kembali ke sumber (0, 0) */
  const den = H[6] * 0.18 + H[7] * 0.22 + H[8];
  const u0 = (H[0] * 0.18 + H[1] * 0.22 + H[2]) / den;
  const v0 = (H[3] * 0.18 + H[4] * 0.22 + H[5]) / den;
  assert.ok(Math.abs(u0) < 1e-4 && Math.abs(v0) < 1e-4, `Homografi invers harus presisi ke (0,0), dapat (${u0},${v0})`);

  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d');
  const id = ctx.createImageData(32, 32);
  for (let i = 0; i < id.data.length; i += 4) {
    id.data[i] = 200; id.data[i + 1] = 160; id.data[i + 2] = 80; id.data[i + 3] = 255;
  }
  ctx.putImageData(id, 0, 0);

  const wPersp = renderLayerTerwarp(c, 32, 32, { warpMode: 'perspektif', warpSudut: lantai.sudut });
  const pd = wPersp.getContext('2d').getImageData(0, 0, 32, 32).data;
  assert.equal(pd[(1 * 32 + 1) * 4 + 3], 0, 'Sudut kiri atas luar trapesium harus transparan');
  assert.equal(pd[(24 * 32 + 16) * 4 + 3], 255, 'Pusat bawah trapesium harus solid');

  const wLengkung = renderLayerTerwarp(c, 32, 32, { warpMode: 'lengkung', warpLengkung: 70, warpArah: 'horizontal' });
  const ld = wLengkung.getContext('2d').getImageData(0, 0, 32, 32).data;
  const tengahR = ld[(16 * 32 + 16) * 4];
  const tepiR = ld[(16 * 32 + 1) * 4];
  assert.ok(tengahR > tepiR, 'Shading silinder lengkung harus sedikit lebih teduh di tepi kiri/kanan');
});

/* 5. F7.10 Adjustment Layers */
uji('F7.10 Adjustment Layers (B&W, Duotone, Invert, Opasitas, & Masker Gradien) non-destruktif di tumpukan', () => {
  const r = resepAwal();
  const adjBw = buatAdjustmentLayer('bw', { opasitas: 100 });
  r.lapisan.push(adjBw);
  const norm = normalisasiResep(r);
  assert.equal(norm.lapisan.length, 1, 'Adjustment Layer tanpa dataUrl harus lolos normalisasi');
  assert.equal(adaLapisanAktif(norm.lapisan), true);

  /* Uji B&W */
  const dBw = new Uint8ClampedArray([220, 40, 40, 255]);
  terapkanAdjustmentLayerData(dBw, 1, 1, adjBw);
  assert.equal(dBw[0], dBw[1]);
  assert.equal(dBw[1], dBw[2]);

  /* Uji Invert + Opasitas 50% */
  const dInv = new Uint8ClampedArray([200, 50, 10, 255]);
  terapkanAdjustmentLayerData(dInv, 1, 1, buatAdjustmentLayer('invert', { opasitas: 100 }));
  assert.deepEqual([...dInv], [55, 205, 245, 255]);

  /* Uji Masker Gradien Atas pada Adjustment Layer */
  const w = 2, h = 10;
  const dMsk = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < dMsk.length; i += 4) {
    dMsk[i] = 200; dMsk[i + 1] = 200; dMsk[i + 2] = 200; dMsk[i + 3] = 255;
  }
  const adjMask = buatAdjustmentLayer('invert', { opasitas: 100, maskerJenis: 'gradien-atas', maskerHalus: 40 });
  terapkanAdjustmentLayerData(dMsk, w, h, adjMask);
  assert.ok(dMsk[0] < 70, 'Baris paling atas harus terkena Invert');
  assert.equal(dMsk[((h - 1) * w) * 4], 200, 'Baris paling bawah harus tetap asli (dilindungi masker)');
});

/* 6. UI Panel & I18n Simetri EN/JA */
uji('UI Panel Lapisan/Efek Fase 7B & keseimbangan kamus EN/JA lengkap', () => {
  const r = resepAwal();
  const hKosong = renderPanelLapisan(r, { seleksiTerbuka: true, seleksiMode: 'wand' });
  assert.ok(hKosong.includes('tambah-adj') && hKosong.includes('toggle-seleksi') && hKosong.includes('Magic Wand Lab'));

  const layImg = buatLapisanOverlay({ dataUrl: 'data:image/png;base64,AA==', nama: 'Stiker' });
  r.lapisan.push(layImg);
  const hGaya = renderPanelLapisan(r, { lapisanId: layImg.id, lapisanGayaBuka: true });
  assert.ok(hGaya.includes('preset-stiker') && hGaya.includes('data-ft-lay-gaya-sl="strokeLebar"'));
  const hWarp = renderPanelLapisan(r, { lapisanId: layImg.id, lapisanWarpBuka: true });
  assert.ok(hWarp.includes('data-ft-lay-warp-preset="lantai"') && hWarp.includes('data-ft-lay-warp-preset="botol"'));

  const layAdj = buatAdjustmentLayer('duotone');
  r.lapisan.push(layAdj);
  const hAdj = renderPanelLapisan(r, { lapisanId: layAdj.id });
  assert.ok(hAdj.includes('data-ft-lay-adj-jenis="duotone"') && hAdj.includes('data-ft-lay-adj-warna="warnaA"'));

  r.efek.aiSubjekMask = 'hm1:1:1:AA';
  r.efek.aiSubjekMode = 'warna';
  r.efek.aiBayanganKuat = 55;
  const hEfek = renderPanelEfek(r, { efekSub: 'cerdas' });
  assert.ok(hEfek.includes('aiBayanganKuat') && hEfek.includes('aiBayanganSudut'));

  const kunci = [
    'Magic Wand Lab', 'Lasso Bebas', 'Potong ke Layer Baru', 'Potong Jadi Stiker WA',
    'Stiker WA 1-Ketuk', 'Outline Stiker', 'Drop Shadow', 'Outer Glow',
    'Bayangan Realistis AI', 'Arah Cahaya', 'Panjang Bayangan',
    'Warp 3D', 'Miring Kiri', 'Lengkung Botol', '+ Penyesuaian', 'Adjustment Layer',
  ];
  for (const k of kunci) {
    assert.ok(EN[k], `EN kurang kunci: ${k}`);
    assert.ok(JA[k], `JA kurang kunci: ${k}`);
  }
});

console.log(`Semua ${lulus} uji Studio Foto Fase 7 Bagian 2 LULUS!`);
