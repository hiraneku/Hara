/* Uji Studio Foto Fase 6 — Gelombang 2 (Masking & Retouch Kelas Studio, F6.7–F6.9):
   - F6.7: Luminance Range Mask (Sorotan/Bayangan + Invert) & Color Range Mask (Seleksi 1 Warna)
   - F6.8: Kuas Retouch Pro (Dodge, Burn, Soft Skin, Detail Brush, Red-Eye Fix)
   - F6.9: Liquify / Warp Mesh (Push, Bloat, Pinch, Reconstruct) Non-Destruktif
   - UI Integrasi & Keseimbangan Kamus EN/JA */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div><div id="toast"></div></body></html>', {
  url: 'https://hiraneku.github.io/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

function buatKonteksMock(canvas) {
  let w = canvas.width || 64;
  let h = canvas.height || 64;
  let buf = new Uint8ClampedArray(w * h * 4);
  const sinkron = () => {
    const nw = Math.max(1, canvas.width || 1);
    const nh = Math.max(1, canvas.height || 1);
    if (nw !== w || nh !== h) { w = nw; h = nh; buf = new Uint8ClampedArray(w * h * 4); }
  };
  const ctx = {
    canvas,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, clip() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, rect() {},
    clearRect() { sinkron(); buf.fill(0); },
    fillRect() { sinkron(); },
    drawImage(src) {
      sinkron();
      const sctx = src && src.__mockCtx;
      if (sctx) {
        const sd = sctx.getImageData(0, 0, src.width, src.height);
        for (let y = 0; y < h; y++) {
          const sy = Math.min(src.height - 1, Math.floor((y / h) * src.height));
          for (let x = 0; x < w; x++) {
            const sx = Math.min(src.width - 1, Math.floor((x / w) * src.width));
            const si = (sy * src.width + sx) * 4;
            const di = (y * w + x) * 4;
            buf[di] = sd.data[si]; buf[di + 1] = sd.data[si + 1];
            buf[di + 2] = sd.data[si + 2]; buf[di + 3] = sd.data[si + 3];
          }
        }
      }
    },
    getImageData(x, y, rw, rh) {
      sinkron();
      const cw = Math.max(1, rw || w);
      const ch = Math.max(1, rh || h);
      const out = new Uint8ClampedArray(cw * ch * 4);
      for (let py = 0; py < ch; py++) {
        for (let px = 0; px < cw; px++) {
          const sx = Math.min(w - 1, Math.max(0, (x || 0) + px));
          const sy = Math.min(h - 1, Math.max(0, (y || 0) + py));
          const si = (sy * w + sx) * 4;
          const di = (py * cw + px) * 4;
          out[di] = buf[si]; out[di + 1] = buf[si + 1];
          out[di + 2] = buf[si + 2]; out[di + 3] = buf[si + 3];
        }
      }
      return { data: out, width: cw, height: ch };
    },
    putImageData(img) { sinkron(); buf.set(img.data.subarray(0, buf.length)); },
  };
  canvas.__mockCtx = ctx;
  return ctx;
}

HTMLCanvasElement.prototype.getContext = function (type) {
  if (type !== '2d') return null;
  if (!this.__mockCtx) buatKonteksMock(this);
  return this.__mockCtx;
};

const verMatch = fs.readFileSync('docs/foto/darkroom-pro.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const panelF3 = await import(`../../docs/foto/panel-fase3.js${vq}`);
const enMod = await import('../../docs/core/bahasa-en.js');
const jaMod = await import('../../docs/core/bahasa-ja.js');
const EN = Object.values(enMod)[0];
const JA = Object.values(jaMod)[0];

function buatKanvas(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y, w, h);
      const i = (y * w + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const hasil = [];
async function uji(nama, fn) { await fn(); hasil.push(nama); }

/* ── F6.7a: Luminance Range Mask ── */
await uji('F6.7: Luminance Range Mask mengedit sorotan saja & Balik Masker mengedit bayangan saja', () => {
  const src = buatKanvas(30, 30, (_, y) => (y < 15 ? [225, 225, 225] : [40, 40, 40]));
  const mSorot = logika.buatMasker('luminance', { lMin: 70, lMax: 100, lHalus: 10, exposure: -80 });
  const out1 = document.createElement('canvas');
  mesin.renderKeKanvas(src, { masker: [mSorot] }, out1, { paksa2D: true });
  const c1 = out1.getContext('2d');
  assert.ok(c1.getImageData(15, 5, 1, 1).data[0] < 150, 'Area sorotan harus digelapkan');
  assert.equal(c1.getImageData(15, 25, 1, 1).data[0], 40, 'Area bayangan harus tetap utuh');

  const mBalik = logika.buatMasker('luminance', { lMin: 70, lMax: 100, lHalus: 10, balik: true, exposure: 80 });
  const out2 = document.createElement('canvas');
  mesin.renderKeKanvas(src, { masker: [mBalik] }, out2, { paksa2D: true });
  const c2 = out2.getContext('2d');
  assert.equal(c2.getImageData(15, 5, 1, 1).data[0], 225, 'Area sorotan harus utuh saat Invert aktif');
  assert.ok(c2.getImageData(15, 25, 1, 1).data[0] > 75, 'Area bayangan harus diterangkan saat Invert aktif');
});

/* ── F6.7b: Color Range Mask ── */
await uji('F6.7: Color Range Mask menyeleksi langit biru saja tanpa menyentuh daun hijau', () => {
  const src = buatKanvas(30, 20, (x) => (x < 15 ? [59, 130, 246] : [40, 185, 70]));
  const mBiru = logika.buatMasker('color', { cTarget: '#3b82f6', cRentang: 28, cHalus: 12, exposure: -85 });
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(src, { masker: [mBiru] }, out, { paksa2D: true });
  const ctx = out.getContext('2d');
  const biru = ctx.getImageData(6, 10, 1, 1).data;
  const hijau = ctx.getImageData(24, 10, 1, 1).data;
  assert.ok(biru[2] < 140, `Langit biru harus digelapkan, dapat B=${biru[2]}`);
  assert.equal(hijau[1], 185, `Daun hijau harus tetap utuh 185, dapat G=${hijau[1]}`);
});

/* ── F6.8a: Dodge & Burn Brush ── */
await uji('F6.8: Kuas Dodge menerangkan & Kuas Burn menggelapkan secara lokal sesuai radius kuas', () => {
  const src = buatKanvas(40, 40, () => [120, 120, 120]);
  const outD = document.createElement('canvas');
  mesin.renderKeKanvas(src, {
    retouch: [logika.buatGoresanRetouch({ jenis: 'dodge', ukuran: 22, opasitas: 100, dx: 0.5, dy: 0.5, titik: [[0.5, 0.5]] })],
  }, outD, { paksa2D: true });
  const cD = outD.getContext('2d');
  assert.ok(cD.getImageData(20, 20, 1, 1).data[0] > 155, 'Pusat Dodge harus jauh lebih terang (>155)');
  assert.equal(cD.getImageData(2, 2, 1, 1).data[0], 120, 'Luar kuas Dodge harus utuh 120');

  const outB = document.createElement('canvas');
  mesin.renderKeKanvas(src, {
    retouch: [logika.buatGoresanRetouch({ jenis: 'burn', ukuran: 22, opasitas: 100, dx: 0.5, dy: 0.5, titik: [[0.5, 0.5]] })],
  }, outB, { paksa2D: true });
  const cB = outB.getContext('2d');
  assert.ok(cB.getImageData(20, 20, 1, 1).data[0] < 85, 'Pusat Burn harus jauh lebih gelap (<85)');
  assert.equal(cB.getImageData(2, 2, 1, 1).data[0], 120, 'Luar kuas Burn harus utuh 120');
});

/* ── F6.8b: Soft Skin, Detail Brush, & Red-Eye Fix ── */
await uji('F6.8: Soft Skin menghaluskan grain lokal, Detail mempertajam tepi, & Red-Eye menetralkan pupil merah', () => {
  /* Red-Eye: pupil merah (230,35,35) di tengah dengan catchlight putih (245,245,245) di (21,20) */
  const mata = buatKanvas(40, 40, (x, y) => {
    if (x === 21 && y === 20) return [245, 245, 245];
    if (Math.hypot(x - 20, y - 20) <= 5) return [230, 35, 35];
    return [180, 150, 130];
  });
  const outRe = document.createElement('canvas');
  mesin.renderKeKanvas(mata, {
    retouch: [logika.buatGoresanRetouch({ jenis: 'redeye', ukuran: 22, opasitas: 100, dx: 0.5, dy: 0.5, titik: [[0.5, 0.5]] })],
  }, outRe, { paksa2D: true });
  const cRe = outRe.getContext('2d');
  const pupil = cRe.getImageData(19, 20, 1, 1).data;
  const catchlight = cRe.getImageData(21, 20, 1, 1).data;
  assert.ok(pupil[0] < 95, `Pupil merah harus dinetralkan jadi gelap (<95), dapat R=${pupil[0]}`);
  assert.ok(catchlight[0] > 235, `Catchlight putih mata harus tetap terjaga (>235), dapat R=${catchlight[0]}`);

  /* Soft Skin: meredam variasi bintik ±14 di dalam area kuas */
  const kulit = buatKanvas(40, 40, (x, y) => {
    const n = (x + y) % 2 === 0 ? 14 : -14;
    return [195 + n, 155 + n, 130 + n];
  });
  const outSk = document.createElement('canvas');
  mesin.renderKeKanvas(kulit, {
    retouch: [logika.buatGoresanRetouch({ jenis: 'skin', ukuran: 25, opasitas: 100, dx: 0.5, dy: 0.5, titik: [[0.5, 0.5]] })],
  }, outSk, { paksa2D: true });
  const cSk = outSk.getContext('2d');
  const dDalam = Math.abs(cSk.getImageData(20, 20, 1, 1).data[0] - cSk.getImageData(21, 20, 1, 1).data[0]);
  const dLuar = Math.abs(cSk.getImageData(2, 2, 1, 1).data[0] - cSk.getImageData(3, 2, 1, 1).data[0]);
  assert.ok(dDalam < dLuar - 10, `Soft Skin harus menghaluskan variasi tekstur di dalam kuas: dalam=${dDalam}, luar=${dLuar}`);

  /* Detail Brush: menajamkan tepi hitam-putih di pusat */
  const tepi = buatKanvas(40, 40, (x) => (x < 20 ? [70, 70, 70] : [180, 180, 180]));
  const outDt = document.createElement('canvas');
  mesin.renderKeKanvas(tepi, {
    retouch: [logika.buatGoresanRetouch({ jenis: 'detail', ukuran: 24, opasitas: 100, dx: 0.5, dy: 0.5, titik: [[0.5, 0.5]] })],
  }, outDt, { paksa2D: true });
  const cDt = outDt.getContext('2d');
  assert.ok(cDt.getImageData(20, 20, 1, 1).data[0] > 210, 'Detail Brush harus menaikkan kontras sisi terang tepi (>210)');
  assert.ok(cDt.getImageData(19, 20, 1, 1).data[0] < 45, 'Detail Brush harus memperdalam sisi gelap tepi (<45)');
});

/* ── F6.9: Liquify / Warp Mesh (Push, Bloat, Pinch, Reconstruct) ── */
await uji('F6.9: Liquify Push menggeser garis, Bloat memperbesar, Pinch memperkecil, & Reconstruct memulihkan', () => {
  /* Lingkaran merah radius 7 di tengah kanvas 50×50 */
  const bola = buatKanvas(50, 50, (x, y) => (Math.hypot(x - 25, y - 25) <= 7 ? [235, 30, 30] : [20, 20, 20]));
  const hitungMerah = (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let cnt = 0, sumX = 0;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i] > 140 && d[i + 1] < 80) { cnt++; sumX += x; }
      }
    }
    return { cnt, cx: cnt ? sumX / cnt : 0 };
  };
  const awal = hitungMerah(bola);

  /* 1. Push ke kanan */
  const outPush = document.createElement('canvas');
  const sPush = logika.buatGoresanLiquify({ mode: 'push', ukuran: 28, kuat: 95, titik: [[0.45, 0.5], [0.60, 0.5], [0.72, 0.5]] });
  mesin.renderKeKanvas(bola, { liquify: [sPush] }, outPush, { paksa2D: true });
  const pPush = hitungMerah(outPush);
  assert.ok(pPush.cx > awal.cx + 1.5, `Liquify Push harus menggeser pusat bola ke kanan: awal=${awal.cx.toFixed(1)}, baru=${pPush.cx.toFixed(1)}`);

  /* 2. Bloat memperbesar area merah */
  const outBloat = document.createElement('canvas');
  const sBloat = logika.buatGoresanLiquify({ mode: 'bloat', ukuran: 38, kuat: 90, titik: [[0.5, 0.5], [0.5, 0.5]] });
  mesin.renderKeKanvas(bola, { liquify: [sBloat] }, outBloat, { paksa2D: true });
  const pBloat = hitungMerah(outBloat);
  assert.ok(pBloat.cnt > awal.cnt + 25, `Liquify Bloat harus memperluas bola merah: awal=${awal.cnt}, bloat=${pBloat.cnt}`);

  /* 3. Pinch memperkecil area merah */
  const outPinch = document.createElement('canvas');
  const sPinch = logika.buatGoresanLiquify({ mode: 'pinch', ukuran: 38, kuat: 90, titik: [[0.5, 0.5], [0.5, 0.5]] });
  mesin.renderKeKanvas(bola, { liquify: [sPinch] }, outPinch, { paksa2D: true });
  const pPinch = hitungMerah(outPinch);
  assert.ok(pPinch.cnt < awal.cnt - 20, `Liquify Pinch harus memperkecil bola merah: awal=${awal.cnt}, pinch=${pPinch.cnt}`);

  /* 4. Reconstruct memulihkan Bloat kembali mendekati ukuran awal */
  const outRec = document.createElement('canvas');
  const sRec = logika.buatGoresanLiquify({ mode: 'reconstruct', ukuran: 40, kuat: 100, titik: [[0.5, 0.5], [0.5, 0.5], [0.5, 0.5]] });
  mesin.renderKeKanvas(bola, { liquify: [sBloat, sRec] }, outRec, { paksa2D: true });
  const pRec = hitungMerah(outRec);
  assert.ok(Math.abs(pRec.cnt - awal.cnt) < Math.abs(pBloat.cnt - awal.cnt) * 0.55,
    `Reconstruct harus menarik ukuran bola kembali mendekati awal: awal=${awal.cnt}, bloat=${pBloat.cnt}, rec=${pRec.cnt}`);

  /* Status tab & reset */
  const r = logika.normalisasiResep({ liquify: [sBloat] });
  assert.equal(logika.tabAktifBerisiEdit(r).retouch, true);
  assert.equal(logika.resetBagianResep(r, 'retouch').liquify.length, 0);
});

/* ── UI & i18n Fase 6B ── */
await uji('UI & i18n Fase 6B: Panel Masker Rentang + 7 Kuas Retouch Pro + Liquify Warp + EN/JA seimbang', () => {
  const rMsk = logika.normalisasiResep({ masker: [logika.buatMasker('color', { cTarget: '#3b82f6' })] });
  const hMsk = panelF3.renderPanelMasker(rMsk, { maskerId: rMsk.masker[0].id });
  assert.ok(hMsk.includes('data-ft-msk-tambah="luminance"') && hMsk.includes('data-ft-msk-tambah="color"'));
  assert.ok(hMsk.includes('data-ft-msk-aksi="pipet-warna"') && hMsk.includes('data-ft-msk-warna'));

  const hRt = panelF3.renderPanelRetouch(logika.resepAwal(), { retouchSub: 'retouch', retouchMode: 'dodge' });
  for (const m of ['heal', 'clone', 'dodge', 'burn', 'skin', 'detail', 'redeye']) {
    assert.ok(hRt.includes(`data-ft-rt-mode="${m}"`), `Mode retouch ${m} harus tampil di panel`);
  }
  const hLq = panelF3.renderPanelRetouch(logika.resepAwal(), { retouchSub: 'liquify', liquifyMode: 'bloat' });
  for (const m of ['push', 'bloat', 'pinch', 'reconstruct']) {
    assert.ok(hLq.includes(`data-ft-lq-mode="${m}"`), `Mode liquify ${m} harus tampil di panel`);
  }

  const kunci = [
    'Masker Kecerahan', 'Masker Warna', 'Pilih di Foto', 'Rentang Min', 'Rentang Maks',
    'Retouch Pro', 'Liquify Warp', 'Dodge', 'Burn', 'Soft Skin', 'Red-Eye',
    'Dorong', 'Kembung', 'Kecilkan',
  ];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto Fase 6B (Masking & Retouch Studio): ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
