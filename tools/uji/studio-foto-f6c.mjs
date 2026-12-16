/* Uji Studio Foto Fase 6 — Gelombang 3 (Komposit, Desain Grafis, & Konten Modern, F6.10–F6.14):
   - F6.10: Layer Masking (Gradien 5-arah, Radial, Kuas Hapus/Pulihkan, Invert) & Double Exposure
   - F6.11: Screenshot Beautifier & Smart Mockup (Browser macOS, Ponsel, Kartu 3D + Mesh Gradient + Noise)
   - F6.12: Canvas Extend / Outpaint Fill (Cermin Halus, Warna Tepi, Blur Menyatu)
   - F6.13: 8 Bentuk Vektor Kustom SVG & Generator QR Code ISO/IEC 18004 100% Offline
   - F6.14: Impor Font Lokal, Perataan 6-Arah, & Smart Snap Guide Antar-Lapisan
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

function parseCssWarna(s) {
  if (!s || typeof s !== 'string') return [40, 50, 70, 255];
  const mRgb = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (mRgb) return [+mRgb[1], +mRgb[2], +mRgb[3], mRgb[4] !== undefined ? Math.round(+mRgb[4] * 255) : 255];
  const hex = s.replace('#', '');
  if (hex.length === 6) {
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), 255];
  }
  return [40, 50, 70, 255];
}

function buatKonteksMock(canvas) {
  let w = canvas.width || 64;
  let h = canvas.height || 64;
  let buf = new Uint8ClampedArray(w * h * 4);
  const sinkron = () => {
    const nw = Math.max(1, canvas.width || 1);
    const nh = Math.max(1, canvas.height || 1);
    if (nw !== w || nh !== h) { w = nw; h = nh; buf = new Uint8ClampedArray(w * h * 4); }
  };
  let tx = 0, ty = 0;
  const stack = [];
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
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, rect() {},
    fill() {}, stroke() {}, fillText() {},
    measureText(t) { return { width: String(t || '').length * 8 }; },
    createLinearGradient(_x0, _y0, _x1, _y1) {
      const stops = [];
      return { __grad: 'lin', stops, addColorStop(p, c) { stops.push([p, parseCssWarna(c)]); } };
    },
    createRadialGradient(_x0, _y0, _r0, _x1, _y1, _r1) {
      const stops = [];
      return { __grad: 'rad', stops, addColorStop(p, c) { stops.push([p, parseCssWarna(c)]); } };
    },
    clearRect() { sinkron(); buf.fill(0); },
    fillRect(rx, ry, rw, rh) {
      sinkron();
      const x0 = Math.max(0, Math.floor(rx || 0));
      const y0 = Math.max(0, Math.floor(ry || 0));
      const x1 = Math.min(w, Math.ceil((rx || 0) + (rw ?? w)));
      const y1 = Math.min(h, Math.ceil((ry || 0) + (rh ?? h)));
      const fs = ctx.fillStyle;
      for (let y = y0; y < y1; y++) {
        const ty = h > 1 ? y / (h - 1) : 0;
        let col;
        if (fs && fs.__grad && fs.stops.length >= 2) {
          const c0 = fs.stops[0][1], c1 = fs.stops[fs.stops.length - 1][1];
          const k = fs.__grad === 'lin' ? ty : 0.35;
          col = [
            Math.round(c0[0] + (c1[0] - c0[0]) * k),
            Math.round(c0[1] + (c1[1] - c0[1]) * k),
            Math.round(c0[2] + (c1[2] - c0[2]) * k),
            Math.round(c0[3] + (c1[3] - c0[3]) * k),
          ];
        } else {
          col = parseCssWarna(fs);
        }
        const a = (col[3] / 255) * (ctx.globalAlpha ?? 1);
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 4;
          buf[i]     = Math.round(buf[i] * (1 - a) + col[0] * a);
          buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + col[1] * a);
          buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + col[2] * a);
          buf[i + 3] = Math.max(buf[i + 3], Math.round(a * 255));
        }
      }
    },
    drawImage(src, ...args) {
      sinkron();
      const sctx = src && src.__mockCtx;
      if (!sctx) return;
      const sd = sctx.getImageData(0, 0, src.width, src.height);
      let dx = 0, dy = 0, dw = w, dh = h;
      if (args.length === 2) { [dx, dy] = args; dw = src.width; dh = src.height; }
      else if (args.length === 4) { [dx, dy, dw, dh] = args; }
      else if (args.length === 8) { [, , , , dx, dy, dw, dh] = args; }
      dx += tx; dy += ty;
      const x0 = Math.max(0, Math.floor(dx)), y0 = Math.max(0, Math.floor(dy));
      const x1 = Math.min(w, Math.ceil(dx + dw)), y1 = Math.min(h, Math.ceil(dy + dh));
      for (let y = y0; y < y1; y++) {
        const sy = Math.min(src.height - 1, Math.max(0, Math.floor(((y - dy) / Math.max(1, dh)) * src.height)));
        for (let x = x0; x < x1; x++) {
          const sx = Math.min(src.width - 1, Math.max(0, Math.floor(((x - dx) / Math.max(1, dw)) * src.width)));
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

const verMatch = fs.readFileSync('docs/foto/desain-pro.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const desain = await import(`../../docs/foto/desain-pro.js${vq}`);
const panelF3 = await import(`../../docs/foto/panel-fase3.js${vq}`);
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

/* ── F6.10: Layer Masking & Double Exposure ── */
await uji('F6.10: Layer Masking Gradien, Radial, Balik Masker, Kuas Hapus/Pulihkan, & koordinat lokal rotasi', () => {
  const img = buatKanvas(40, 40, () => [220, 80, 50]);

  /* Gradien Atas */
  const cAtas = desain.buatKanvasLapisanBermasker(img, 40, 40, { maskerJenis: 'gradien-atas', maskerHalus: 60 });
  const aAtas = cAtas.getContext('2d').getImageData(20, 1, 1, 1).data[3];
  const aBawah = cAtas.getContext('2d').getImageData(20, 38, 1, 1).data[3];
  assert.ok(aAtas < 20 && aBawah > 240, `Gradien atas harus pudar di atas (${aAtas}) dan solid di bawah (${aBawah})`);

  /* Balik Masker */
  const cBalik = desain.buatKanvasLapisanBermasker(img, 40, 40, { maskerJenis: 'gradien-atas', maskerHalus: 60, maskerBalik: true });
  assert.ok(cBalik.getContext('2d').getImageData(20, 1, 1, 1).data[3] > 235, 'Balik masker harus membuat bagian atas solid');

  /* Radial (Double Exposure) */
  const cRad = desain.buatKanvasLapisanBermasker(img, 40, 40, { maskerJenis: 'radial', maskerHalus: 65 });
  assert.ok(cRad.getContext('2d').getImageData(20, 20, 1, 1).data[3] > 240, 'Pusat radial harus solid');
  assert.ok(cRad.getContext('2d').getImageData(0, 0, 1, 1).data[3] < 20, 'Sudut radial harus transparan');

  /* Kuas Hapus lalu Pulihkan */
  const cHapus = desain.buatKanvasLapisanBermasker(img, 40, 40, {
    maskerJenis: 'kuas', maskerUkuran: 28, maskerHalus: 40, maskerTitik: [[0.5, 0.5, 0]],
  });
  assert.equal(cHapus.getContext('2d').getImageData(20, 20, 1, 1).data[3], 0, 'Kuas hapus harus menghapus pusat ke alpha=0');
  assert.equal(cHapus.getContext('2d').getImageData(2, 2, 1, 1).data[3], 255, 'Area di luar kuas hapus harus tetap 255');

  const cPulih = desain.buatKanvasLapisanBermasker(img, 40, 40, {
    maskerJenis: 'kuas', maskerUkuran: 28, maskerHalus: 40, maskerTitik: [[0.5, 0.5, 0], [0.5, 0.5, 1]],
  });
  assert.equal(cPulih.getContext('2d').getImageData(20, 20, 1, 1).data[3], 255, 'Kuas pulihkan harus mengembalikan alpha=255');

  /* Transformasi koordinat lokal lapisan saat diputar 90° */
  const loc = desain.kanvasKeLokalLapisan(0.5, 0.5, { x: 0.5, y: 0.5, skala: 0.5, rasio: 1, rotasi: 90 }, 100, 100);
  assert.ok(Math.abs(loc.lx - 0.5) < 1e-6 && Math.abs(loc.ly - 0.5) < 1e-6);
});

/* ── F6.11: Screenshot Beautifier & Smart Mockup (Browser macOS, Ponsel, Kartu 3D + Mesh + Noise) ── */
await uji('F6.11: Smart Mockup Browser macOS, Ponsel, & Kartu 3D dengan Mesh Gradient + Noise', () => {
  const src = buatKanvas(120, 90, () => [80, 140, 210]);
  for (const jenis of ['mockup-browser', 'mockup-ponsel', 'mockup-kartu3d']) {
    const g = logika.hitungGeometriBingkai(120, 90, { jenis, tebal: 20 });
    assert.ok(g.outW > 120 && g.outH > 90, `Mockup ${jenis} harus memperbesar kanvas dengan padding latar`);
    if (jenis === 'mockup-browser') assert.ok(g.headerH >= 24, 'Mockup Browser harus punya bilah header macOS');

    const out = document.createElement('canvas');
    mesin.renderKeKanvas(src, {
      bingkai: { jenis, mesh: 'aurora', noise: 35, tebal: 20, sudut: 14, bayangan: 60, teksJudul: 'hara.app' },
    }, out, { paksa2D: true });
    assert.equal(out.width, g.outW);
    assert.equal(out.height, g.outH);
    /* Verifikasi latar memiliki variasi noise (bukan solid identik) */
    const d0 = out.getContext('2d').getImageData(2, 2, 1, 1).data;
    const d1 = out.getContext('2d').getImageData(3, 2, 1, 1).data;
    assert.ok(d0[3] === 255 && (d0[0] !== d1[0] || d0[1] !== d1[1] || d0[2] !== d1[2]), `Noise Mesh ${jenis} harus aktif`);
  }
});

/* ── F6.12: Canvas Extend / Outpaint Fill ── */
await uji('F6.12: Perluas Kanvas (Outpaint) ke Story 9:16 & 16:9 dengan mode Cermin, Warna Tepi, & Blur', () => {
  const src = buatKanvas(80, 80, (_, y) => (y < 40 ? [35, 110, 240] : [235, 130, 40]));

  /* Mode Warna Tepi -> 9:16: atas bernuansa biru, bawah bernuansa hangat oranye */
  const outTepi = document.createElement('canvas');
  mesin.renderKeKanvas(src, { bingkai: { jenis: 'rasio-9:16', isianPerluas: 'tepi', tebal: 0 } }, outTepi, { paksa2D: true });
  assert.ok(Math.abs(outTepi.width / outTepi.height - 9 / 16) < 0.02, 'Rasio harus tepat 9:16');
  const pAtas = outTepi.getContext('2d').getImageData(40, 4, 1, 1).data;
  const pBawah = outTepi.getContext('2d').getImageData(40, outTepi.height - 5, 1, 1).data;
  assert.ok(pAtas[2] > pAtas[0], `Outpaint tepi atas harus bernuansa biru, dapat RGB(${pAtas[0]},${pAtas[1]},${pAtas[2]})`);
  assert.ok(pBawah[0] > pBawah[2], `Outpaint tepi bawah harus bernuansa hangat, dapat RGB(${pBawah[0]},${pBawah[1]},${pBawah[2]})`);

  /* Mode Cermin & Blur -> 16:9 terisi penuh tanpa transparan */
  for (const mode of ['cermin', 'blur']) {
    const out = document.createElement('canvas');
    mesin.renderKeKanvas(src, { bingkai: { jenis: 'rasio-16:9', isianPerluas: mode, tebal: 0 } }, out, { paksa2D: true });
    assert.ok(Math.abs(out.width / out.height - 16 / 9) < 0.02, `Rasio ${mode} harus tepat 16:9`);
    assert.equal(out.getContext('2d').getImageData(4, 40, 1, 1).data[3], 255, `Area outpaint ${mode} harus solid`);
  }
});

/* ── F6.13: 8 Bentuk Vektor Kustom & Generator QR Code ISO/IEC 18004 Offline ── */
await uji('F6.13: 8 Bentuk Vektor SVG tajam & Generator QR Code ISO/IEC 18004 (Finder/Timing/Dark Module valid)', () => {
  for (const b of desain.BENTUK_VEKTOR) {
    const res = desain.buatDataUrlBentukVektor({ jenis: b.id, warnaIsi: '#ec4899', warnaGaris: '#ffffff' });
    assert.ok(res.dataUrl.startsWith('data:image/svg+xml;charset=utf-8,'), `Bentuk ${b.id} harus SVG Data URL`);
    assert.ok(decodeURIComponent(res.dataUrl).includes('#ec4899'), `Bentuk ${b.id} harus memakai warna isi kustom`);
  }

  /* Verifikasi struktur standar QR Code ISO/IEC 18004 */
  const mat1 = desain.buatMatriksQr('https://hara.app');
  const N = mat1.length;
  assert.ok(N >= 21 && (N - 21) % 4 === 0, `Ukuran matriks QR harus 21+4k, dapat ${N}`);
  /* Cek 3 Finder Pattern 7×7 (tepi luar hitam, cincin dalam putih, pusat 3×3 hitam) */
  for (const [r0, c0] of [[0, 0], [0, N - 7], [N - 7, 0]]) {
    assert.equal(mat1[r0][c0], true, 'Sudut luar finder harus hitam');
    assert.equal(mat1[r0 + 1][c0 + 1], false, 'Cincin dalam finder harus putih');
    assert.equal(mat1[r0 + 3][c0 + 3], true, 'Pusat finder harus hitam');
  }
  /* Dark Module standar di (N-8, 8) */
  assert.equal(mat1[N - 8][8], true, 'Dark Module standar QR harus aktif');
  /* Timing pattern berselang-seling di baris 6 */
  assert.equal(mat1[6][8], true);
  assert.equal(mat1[6][9], false);
  assert.equal(mat1[6][10], true);

  /* Teks panjang otomatis naik versi */
  const matPanjang = desain.buatMatriksQr('https://hara.app/studio-foto?fitur=qrcode-offline-iso-18004&versi=pro');
  assert.ok(matPanjang.length >= 33, `Teks panjang harus naik versi (>=33), dapat ${matPanjang.length}`);

  const qrSvg = desain.buatDataUrlQrCode('Hara Studio', { warnaDepan: '#1e293b', warnaLatar: '#f8fafc', bulat: true });
  assert.ok(qrSvg.dataUrl.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(decodeURIComponent(qrSvg.dataUrl).includes('rx="3.1"'), 'Opsi Sudut Bulat QR harus merender modul rx');
});

/* ── F6.14: Impor Font Lokal, Perataan 6-Arah, & Smart Snap Guide Antar-Lapisan ── */
await uji('F6.14: Simpan/Hapus Font Lokal, Perataan 6-Arah akurat, & Snap Guide antar-lapisan + tengah kanvas', async () => {
  localStorage.clear();
  const entri = await desain.simpanFontKustom('ClashDisplay.woff2', 'data:font/woff2;base64,d09GMgABAAAA');
  assert.ok(entri.id.startsWith('custom:') && entri.nama === 'ClashDisplay');
  assert.equal(desain.muatDaftarFontKustom().length, 1);

  /* Resep teks menerima font custom:<id> */
  const tx = logika.normalisasiSatuTeks({ isi: 'Halo', font: entri.id });
  assert.equal(tx.font, entri.id, 'normalisasiSatuTeks harus mempertahankan ID font lokal kustom');

  desain.hapusFontKustom(entri.id);
  assert.equal(desain.muatDaftarFontKustom().length, 0);

  /* Perataan 6-arah */
  const kotak = { w: 0.2, h: 0.1 };
  assert.ok(desain.ratakanItem6Arah({ x: 0.5, y: 0.5 }, 'kiri', kotak).x < 0.2);
  assert.equal(desain.ratakanItem6Arah({ x: 0.2, y: 0.5 }, 'tengah-h', kotak).x, 0.5);
  assert.ok(desain.ratakanItem6Arah({ x: 0.5, y: 0.5 }, 'kanan', kotak).x > 0.8);
  assert.ok(desain.ratakanItem6Arah({ x: 0.5, y: 0.5 }, 'atas', kotak).y < 0.15);
  assert.equal(desain.ratakanItem6Arah({ x: 0.5, y: 0.8 }, 'tengah-v', kotak).y, 0.5);
  assert.ok(desain.ratakanItem6Arah({ x: 0.5, y: 0.5 }, 'bawah', kotak).y > 0.85);

  /* Smart Snap Guide ke tengah kanvas (x=0.5) & ke posisi y lapisan lain (y=0.345) */
  const snap = desain.hitungSnapPosisi(0.508, 0.34, 'a', [{ id: 'b', x: 0.72, y: 0.345, tampil: true }], 0.02);
  assert.equal(snap.x, 0.5, 'Harus snap ke pusat kanvas x=0.5');
  assert.equal(snap.snapX, 0.5);
  assert.equal(snap.y, 0.345, 'Harus snap ke koordinat y lapisan lain (0.345)');
  assert.equal(snap.snapY, 0.345);
});

/* ── UI & i18n Gelombang 3 ── */
await uji('UI & i18n Fase 6C: Panel Lapisan (Masker/DoubleExp/Bentuk/QR), Teks (+Font/6-Arah), Bingkai (Mockup/Outpaint), & EN/JA', () => {
  const lay = logika.buatLapisanOverlay({ nama: 'Foto 2', dataUrl: 'data:image/png;base64,AA==', maskerJenis: 'radial' });
  const hLay = panelF3.renderPanelLapisan(logika.normalisasiResep({ lapisan: [lay] }), { lapisanId: lay.id, qrTerbuka: true });
  assert.ok(hLay.includes('data-ft-lay-aksi="double-exp"') && hLay.includes('data-ft-lay-mjenis="radial"'));
  assert.ok(hLay.includes('data-ft-lay-rata="kiri"') && hLay.includes('data-ft-qr-tempel'));

  const tx = logika.buatLapisanTeks({ isi: 'Judul' });
  const hTeks = panelPro.renderPanelTeks(logika.normalisasiResep({ teks: [tx] }), { teksId: tx.id });
  assert.ok(hTeks.includes('data-ft-teks-aksi="impor-font"') && hTeks.includes('data-ft-teks-rata="tengah-h"'));

  const hB = panelPro.renderPanelBingkai(logika.normalisasiResep({ bingkai: { jenis: 'mockup-browser', mesh: 'aurora', noise: 20 } }));
  assert.ok(hB.includes('data-ft-bingkai-jenis="mockup-browser"') && hB.includes('data-ft-bingkai-mesh="aurora"') && hB.includes('data-ft-bingkai-sl="noise"'));

  const hOut = panelPro.renderPanelBingkai(logika.normalisasiResep({ bingkai: { jenis: 'rasio-9:16', isianPerluas: 'cermin' } }));
  assert.ok(hOut.includes('data-ft-bingkai-outpaint="cermin"') && hOut.includes('data-ft-bingkai-outpaint="tepi"'));

  const kunci = [
    'Double Exposure', 'Masker Lapisan', 'Browser macOS', 'Kartu 3D',
    'Perluas Kanvas', 'Cermin Halus', 'Warna Tepi', 'QR Code', 'Tempel QR', 'Ratakan',
  ];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto Fase 6C (Komposit, Mockup, Outpaint, QR, & Font): ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
