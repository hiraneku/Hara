/* Uji Studio Foto Fase 6 — Gelombang 4 (Anotasi Modern, Produksi, & Alur Kerja Pro, F6.15–F6.19):
   - F6.15: Alat Anotasi Modern (Loupe 2×–4×, Spotlight, & Nomor Langkah ① ② ③)
   - F6.16: Smart Auto-Straighten (Deteksi Horizon miring +6° & horizon datar 0°)
   - F6.17: Ekspor Pro (.CUBE 3D LUT roundtrip parseCubeLut, Before/After 3 mode, & PDF 1.4 Multi-Halaman)
   - F6.18: Long Screenshot Stitcher (Vertikal & Horizontal + Overlap Crop)
   - F6.19: History Timeline Visual (daftar + lompatKe) & Multi-Snapshot A/B/C/D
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
  let tx = 0, ty = 0;
  const stack = [];
  const sinkron = () => {
    const nw = Math.max(1, canvas.width || 1);
    const nh = Math.max(1, canvas.height || 1);
    if (nw !== w || nh !== h) { w = nw; h = nh; buf = new Uint8ClampedArray(w * h * 4); }
  };
  const ctx = {
    canvas,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    save() { stack.push({ tx, ty, globalAlpha: ctx.globalAlpha }); },
    restore() { const s = stack.pop(); if (s) { tx = s.tx; ty = s.ty; ctx.globalAlpha = s.globalAlpha; } },
    translate(dx, dy) { tx += dx || 0; ty += dy || 0; },
    rotate() {}, scale() {}, clip() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {}, rect() {},
    fill() {}, stroke() {}, fillText() {},
    measureText(t) { return { width: String(t || '').length * 8 }; },
    clearRect() { sinkron(); buf.fill(0); },
    fillRect() { sinkron(); },
    drawImage(src, ...args) {
      sinkron();
      const sctx = src && src.__mockCtx;
      if (!sctx) return;
      const sd = sctx.getImageData(0, 0, src.width, src.height);
      let sx0 = 0, sy0 = 0, sw = src.width, sh = src.height;
      let dx = 0, dy = 0, dw = w, dh = h;
      if (args.length === 2) { [dx, dy] = args; dw = src.width; dh = src.height; }
      else if (args.length === 4) { [dx, dy, dw, dh] = args; }
      else if (args.length === 8) { [sx0, sy0, sw, sh, dx, dy, dw, dh] = args; }
      dx += tx; dy += ty;
      const x0 = Math.max(0, Math.floor(dx)), y0 = Math.max(0, Math.floor(dy));
      const x1 = Math.min(w, Math.ceil(dx + dw)), y1 = Math.min(h, Math.ceil(dy + dh));
      for (let y = y0; y < y1; y++) {
        const sy = Math.min(src.height - 1, Math.max(0, Math.floor(sy0 + ((y - dy) / Math.max(1, dh)) * sh)));
        for (let x = x0; x < x1; x++) {
          const sx = Math.min(src.width - 1, Math.max(0, Math.floor(sx0 + ((x - dx) / Math.max(1, dw)) * sw)));
          const si = (sy * src.width + sx) * 4;
          const di = (y * w + x) * 4;
          buf[di] = sd.data[si]; buf[di + 1] = sd.data[si + 1];
          buf[di + 2] = sd.data[si + 2]; buf[di + 3] = sd.data[si + 3];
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

const verMatch = fs.readFileSync('docs/foto/produksi-pro.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const lut = await import(`../../docs/foto/lut.js${vq}`);
const produksi = await import(`../../docs/foto/produksi-pro.js${vq}`);
const panelPro = await import(`../../docs/foto/panel-pro.js${vq}`);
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

/* ── F6.15: Loupe 2×–4×, Spotlight, & Nomor Langkah ── */
await uji('F6.15: Spotlight meredupkan sekeliling, Loupe memperbesar detail pusat, & Nomor Langkah berurutan', () => {
  /* Spotlight */
  const terang = buatKanvas(50, 50, () => [220, 220, 220]);
  const outSp = document.createElement('canvas');
  mesin.renderKeKanvas(terang, {
    goresan: [{ id: 's1', jenis: 'spotlight', x1: 0.3, y1: 0.3, x2: 0.7, y2: 0.7, kuat: 70 }],
  }, outSp, { paksa2D: true });
  const cSp = outSp.getContext('2d');
  assert.equal(cSp.getImageData(25, 25, 1, 1).data[0], 220, 'Pusat Spotlight harus tetap 220');
  assert.ok(cSp.getImageData(2, 2, 1, 1).data[0] < 85, 'Luar Spotlight harus diredupkan tajam (<85)');

  /* Loupe 3× memperbesar titik merah 2px di pusat */
  const titik = buatKanvas(50, 50, (x, y) => (Math.hypot(x - 25, y - 25) <= 2 ? [235, 30, 30] : [30, 30, 30]));
  const hitungMerah = c => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let cnt = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 80) cnt++;
    return cnt;
  };
  const awalMerah = hitungMerah(titik);
  const outLp = document.createElement('canvas');
  mesin.renderKeKanvas(titik, {
    goresan: [{ id: 'l1', jenis: 'loupe', x1: 0.25, y1: 0.25, x2: 0.75, y2: 0.75, kuat: 50, warna: '#3b82f6' }],
  }, outLp, { paksa2D: true });
  const baruMerah = hitungMerah(outLp);
  assert.ok(baruMerah > awalMerah * 3, `Loupe 3× harus memperbesar detail merah: awal=${awalMerah}, loupe=${baruMerah}`);

  /* Nomor Langkah otomatis & normalisasi */
  assert.equal(produksi.nomorLangkahBerikutnya([]), 1);
  const gNorm = logika.normalisasiGoresan([
    { id: 'n1', jenis: 'langkah', nomor: 1, x1: 0.2, y1: 0.2, x2: 0.2, y2: 0.2 },
    { id: 'n2', jenis: 'langkah', nomor: 2, x1: 0.6, y1: 0.6, x2: 0.6, y2: 0.6 },
  ]);
  assert.equal(gNorm.length, 2);
  assert.equal(produksi.nomorLangkahBerikutnya(gNorm), 3);
});

/* ── F6.16: Smart Auto-Straighten (Deteksi Horizon) ── */
await uji('F6.16: Smart Auto-Straighten mendeteksi horizon miring +6° -> koreksi ~-6° & horizon datar -> 0°', () => {
  /* Horizon miring +6° */
  const slope = Math.tan((6 * Math.PI) / 180);
  const miring = buatKanvas(120, 80, (x, y, w, h) => {
    const batasY = h / 2 + (x - w / 2) * slope;
    return y < batasY ? [230, 235, 245] : [35, 45, 55];
  });
  const hMiring = produksi.deteksiSudutHorizon(miring);
  assert.ok(Math.abs(hMiring.sudutKoreksi - (-6)) <= 1.5,
    `Horizon miring +6° harus dikoreksi mendekati -6°, dapat ${hMiring.sudutKoreksi}°`);

  /* Horizon datar sempurna 0° */
  const datar = buatKanvas(120, 80, (_, y, _w, h) => (y < h / 2 ? [230, 235, 245] : [35, 45, 55]));
  const hDatar = produksi.deteksiSudutHorizon(datar);
  assert.equal(hDatar.sudutKoreksi, 0, `Horizon datar harus menghasilkan 0°, dapat ${hDatar.sudutKoreksi}°`);
});

/* ── F6.17: Ekspor Pro (.CUBE 3D LUT, Before/After, & PDF Multi-Halaman) ── */
await uji('F6.17: Ekspor .CUBE 3D LUT roundtrip parseCubeLut, Before/After 3 mode, & PDF 1.4 Multi-Halaman valid', () => {
  /* 1. .CUBE 3D LUT */
  const teksCube = produksi.bangunTeksCubeLut({ exposure: 28, temperature: 24, contrast: 15 }, { ukuran: 9, judul: 'Senja Pro' });
  assert.ok(teksCube.includes('LUT_3D_SIZE 9') && teksCube.includes('TITLE "Senja Pro"'));
  const parsed = lut.parseCubeLut(teksCube, 'senja-pro.cube');
  assert.equal(parsed.ok, true, 'Hasil ekspor .CUBE harus lulus parser parseCubeLut Hara');
  assert.equal(parsed.lut.ukuran, 9);
  assert.equal(parsed.lut.data.length, 9 * 9 * 9 * 3);

  /* 2. Before / After */
  const cSbl = buatKanvas(60, 40, () => [60, 90, 220]);
  const cSsd = buatKanvas(60, 40, () => [220, 140, 50]);
  const baSamping = produksi.renderBeforeAfterKeKanvas(cSbl, cSsd, { mode: 'berdampingan' });
  assert.ok(baSamping.width > 120 && baSamping.height === 40);
  assert.equal(baSamping.getContext('2d').getImageData(10, 35, 1, 1).data[2], 220, 'Sisi kiri harus Sebelum (biru)');
  assert.equal(baSamping.getContext('2d').getImageData(baSamping.width - 10, 35, 1, 1).data[0], 220, 'Sisi kanan harus Sesudah (hangat)');

  const baAtasBawah = produksi.renderBeforeAfterKeKanvas(cSbl, cSsd, { mode: 'atas-bawah' });
  assert.ok(baAtasBawah.height > 80 && baAtasBawah.width === 60);

  const baBelah = produksi.renderBeforeAfterKeKanvas(cSbl, cSsd, { mode: 'belah' });
  assert.equal(baBelah.width, 60);
  assert.equal(baBelah.height, 40);

  /* 3. PDF 1.4 Multi-Halaman Offline */
  const dummyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const pdfBytes = produksi.bangunPdfMultiHalamanDariJpeg([
    { bytes: dummyJpeg, width: 800, height: 1200 },
    { bytes: dummyJpeg, width: 1200, height: 800 },
    { bytes: dummyJpeg, width: 600, height: 800 },
  ]);
  const pdfStr = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(pdfStr.startsWith('%PDF-1.4\n'), 'Header harus %PDF-1.4');
  assert.ok(pdfStr.includes('/Count 3'), 'Harus berisi tepat 3 halaman');
  assert.ok(pdfStr.includes('/Filter /DCTDecode'), 'Harus menyematkan stream JPEG /DCTDecode');
  assert.ok(pdfStr.includes('xref\n') && pdfStr.includes('trailer\n') && pdfStr.trim().endsWith('%%EOF'));
});

/* ── F6.18: Long Screenshot Stitcher ── */
await uji('F6.18: Long Screenshot Stitcher menggabung vertikal & horizontal lengkap Overlap Crop presisi', () => {
  const s1 = buatKanvas(100, 80, () => [220, 40, 40]);
  const s2 = buatKanvas(100, 80, () => [40, 200, 60]);
  const s3 = buatKanvas(100, 80, () => [40, 80, 230]);

  const v0 = produksi.gabungScreenshotKeKanvas([s1, s2, s3], { arah: 'vertikal', overlapPct: 0 });
  assert.equal(v0.width, 100);
  assert.equal(v0.height, 240);
  assert.equal(v0.getContext('2d').getImageData(50, 20, 1, 1).data[0], 220);
  assert.equal(v0.getContext('2d').getImageData(50, 120, 1, 1).data[1], 200);
  assert.equal(v0.getContext('2d').getImageData(50, 200, 1, 1).data[2], 230);

  /* Overlap 25%: 80 + 60 + 60 = 200px */
  const v25 = produksi.gabungScreenshotKeKanvas([s1, s2, s3], { arah: 'vertikal', overlapPct: 25 });
  assert.equal(v25.width, 100);
  assert.equal(v25.height, 200);

  /* Horizontal overlap 20%: 100 + 80 = 180px */
  const h20 = produksi.gabungScreenshotKeKanvas([s1, s2], { arah: 'horizontal', overlapPct: 20 });
  assert.equal(h20.width, 180);
  assert.equal(h20.height, 80);
});

/* ── F6.19: History Timeline Visual & Multi-Snapshot A/B/C/D ── */
await uji('F6.19: History Timeline Visual (daftar bernama + lompatKe) & Dialog Multi-Snapshot A/B/C/D', () => {
  const rw = logika.buatRiwayat(logika.resepAwal(), 30);
  rw.dorong({ ...logika.resepAwal(), exposure: 20 }, 'Cahaya');
  rw.dorong({ ...logika.resepAwal(), exposure: 20, saturation: 35 }, 'Warna');
  rw.dorong({ ...logika.resepAwal(), exposure: 20, saturation: 35, contrast: 15 }, 'Kontras');

  const daftar = rw.daftar();
  assert.equal(daftar.length, 4);
  assert.deepEqual(daftar.map(d => d.label), ['Awal', 'Cahaya', 'Warna', 'Kontras']);

  /* Lompat mundur langsung ke indeks 1 (Cahaya) lalu maju ke indeks 3 (Kontras) */
  const r1 = rw.lompatKe(1);
  assert.equal(r1.exposure, 20);
  assert.equal(r1.saturation, 0);
  const r3 = rw.lompatKe(3);
  assert.equal(r3.contrast, 15);

  /* Dialog History & Multi-Snapshot A-D merender semua 4 slot & merespons klik lompat */
  let lompatTarget = -1;
  produksi.bukaDialogRiwayatSnapshot({
    daftarRiwayat: daftar,
    indeksAktif: 3,
    snapshots: { A: { resep: r1, label: 'Cahaya', waktu: Date.now() }, B: null, C: null, D: null },
    slotLihat: '',
    onLompatRiwayat: idx => { lompatTarget = idx; },
  });
  const modal = document.getElementById('ft-modal');
  assert.ok(modal);
  for (const s of ['A', 'B', 'C', 'D']) {
    assert.ok(modal.querySelector(`[data-ft-sn-simpan="${s}"]`), `Slot Snapshot ${s} harus tampil`);
  }
  modal.querySelector('[data-ft-rw-lompat="1"]')?.click();
  assert.equal(lompatTarget, 1, 'Klik item timeline harus memicu onLompatRiwayat(1)');
});

/* ── UI & i18n Gelombang 4 ── */
await uji('UI & i18n Fase 6D: Panel Coret (Loupe/Spotlight/Nomor) + seluruh kamus EN/JA seimbang', () => {
  const hCoret = panelPro.renderPanelCoret(logika.resepAwal(), { coretAlat: 'loupe', sensorKuat: 50 });
  assert.ok(hCoret.includes('data-ft-coret-alat="loupe"'));
  assert.ok(hCoret.includes('data-ft-coret-alat="spotlight"'));
  assert.ok(hCoret.includes('data-ft-coret-alat="langkah"'));
  assert.ok(hCoret.includes('3.0×'), 'Loupe kuat=50 harus tampil 3.0×');

  const kunci = [
    'Auto Lurus', 'Loupe', 'Spotlight', 'Nomor ①',
    'Ekspor .CUBE LUT', 'Before / After', 'PDF Multi-Halaman',
    'Gabung Panjang', 'History Timeline Visual', 'Multi-Snapshot (A / B / C / D)',
  ];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto Fase 6D (Anotasi, Auto-Lurus, Ekspor Pro, Stitcher, & Riwayat): ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
