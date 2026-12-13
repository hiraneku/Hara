/* Uji regresi otomatis Studio Foto AI Lokal On-Demand — Batch 4 (AI-8 s.d. AI-11):
   1. Katalog lengkap 11/11 model Bagian A aktif (`siap: true`)
   2. AI-8 Depth 3D: deteksiDepthLokal, Lens Blur 3D (fokus depan), & Kabut 3D atmosfer
   3. AI-9 Select Sky & Sky Replacement: deteksiLangitLokal, ganti langit Senja, & Auto Sky Mask
   4. AI-10 AI Pewarna Foto B&W: grayscale -> warna semantik (langit biru, darat hijau)
   5. AI-11 Gaya Ilustrasi (Anime, Ghibli, Sketsa Tinta, Cat Minyak), UI Panel, & i18n EN/JA */

import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.btoa = s => Buffer.from(s, 'binary').toString('base64');
globalThis.atob = s => Buffer.from(s, 'base64').toString('binary');
globalThis.ImageData = class ImageData {
  constructor(data, w, h) {
    if (typeof data === 'number') { this.width = data; this.height = w; this.data = new Uint8ClampedArray(data * w * 4); }
    else { this.data = data; this.width = w; this.height = h; }
  }
};

function buatMockKanvas(w = 64, h = 64) {
  let _w = w, _h = h;
  let buf = new Uint8ClampedArray(_w * _h * 4);
  let tx = 0, ty = 0;
  const stack = [];
  const ctx = {
    imageSmoothingEnabled: true, imageSmoothingQuality: 'high', filter: 'none', globalAlpha: 1,
    globalCompositeOperation: 'source-over', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1,
    save() { stack.push({ tx, ty, globalAlpha: this.globalAlpha }); },
    restore() { const s = stack.pop(); if (s) { tx = s.tx; ty = s.ty; this.globalAlpha = s.globalAlpha; } },
    translate(x, y) { tx += x; ty += y; },
    scale() {}, rotate() {}, transform() {}, beginPath() {}, rect() {}, clip() {}, closePath() {},
    clearRect(x, y, rw, rh) { buf.fill(0); },
    fillRect(x, y, rw, rh) {
      const m = /^#([0-9a-f]{6})$/i.exec(String(this.fillStyle));
      if (!m) return;
      const r = parseInt(m[1].slice(0, 2), 16), g = parseInt(m[1].slice(2, 4), 16), b = parseInt(m[1].slice(4, 6), 16);
      const x0 = Math.max(0, Math.floor(x + tx)), y0 = Math.max(0, Math.floor(y + ty));
      const x1 = Math.min(_w, Math.ceil(x + tx + rw)), y1 = Math.min(_h, Math.ceil(y + ty + rh));
      for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
        const i = (py * _w + px) * 4;
        buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
      }
    },
    drawImage(src, ...args) {
      const sbuf = src._buf; if (!sbuf) return;
      const sw = src.width, sh = src.height;
      let sx = 0, sy = 0, sW = sw, sH = sh, dx = 0, dy = 0, dW = _w, dH = _h;
      if (args.length === 2) [dx, dy] = args, dW = sw, dH = sh;
      else if (args.length === 4) [dx, dy, dW, dH] = args;
      else if (args.length === 8) [sx, sy, sW, sH, dx, dy, dW, dH] = args;
      dx += tx; dy += ty;
      for (let y = 0; y < Math.round(dH); y++) {
        const ty2 = Math.round(dy + y); if (ty2 < 0 || ty2 >= _h) continue;
        const fy = Math.min(sh - 1, Math.max(0, Math.floor(sy + (y / Math.max(1, dH)) * sH)));
        for (let x = 0; x < Math.round(dW); x++) {
          const tx2 = Math.round(dx + x); if (tx2 < 0 || tx2 >= _w) continue;
          const fx = Math.min(sw - 1, Math.max(0, Math.floor(sx + (x / Math.max(1, dW)) * sW)));
          const si = (fy * sw + fx) * 4, di = (ty2 * _w + tx2) * 4;
          buf[di] = sbuf[si]; buf[di + 1] = sbuf[si + 1]; buf[di + 2] = sbuf[si + 2]; buf[di + 3] = sbuf[si + 3];
        }
      }
    },
    getImageData(x, y, rw, rh) {
      const out = new Uint8ClampedArray(rw * rh * 4);
      for (let py = 0; py < rh; py++) for (let px = 0; px < rw; px++) {
        const sx = Math.min(_w - 1, Math.max(0, x + px)), sy = Math.min(_h - 1, Math.max(0, y + py));
        const si = (sy * _w + sx) * 4, di = (py * rw + px) * 4;
        out[di] = buf[si]; out[di + 1] = buf[si + 1]; out[di + 2] = buf[si + 2]; out[di + 3] = buf[si + 3];
      }
      return new globalThis.ImageData(out, rw, rh);
    },
    putImageData(img, dx = 0, dy = 0) {
      for (let py = 0; py < img.height; py++) for (let px = 0; px < img.width; px++) {
        const tx2 = dx + px, ty2 = dy + py;
        if (tx2 < 0 || ty2 < 0 || tx2 >= _w || ty2 >= _h) continue;
        const si = (py * img.width + px) * 4, di = (ty2 * _w + tx2) * 4;
        buf[di] = img.data[si]; buf[di + 1] = img.data[si + 1]; buf[di + 2] = img.data[si + 2]; buf[di + 3] = img.data[si + 3];
      }
    },
  };
  return {
    get width() { return _w; },
    set width(v) { _w = Math.max(1, Math.round(v)); buf = new Uint8ClampedArray(_w * _h * 4); },
    get height() { return _h; },
    set height(v) { _h = Math.max(1, Math.round(v)); buf = new Uint8ClampedArray(_w * _h * 4); },
    get naturalWidth() { return _w; },
    get naturalHeight() { return _h; },
    get _buf() { return buf; },
    getContext: () => ctx,
  };
}
const origCreate = document.createElement.bind(document);
document.createElement = (tag, ...rest) => tag.toLowerCase() === 'canvas' ? buatMockKanvas(64, 64) : origCreate(tag, ...rest);

const { KATALOG_AI_MODEL } = await import('../../docs/foto/ai-manajer.js');
const {
  deteksiDepthLokal, terapkanDepth3dAi, deteksiLangitLokal, terapkanLangitAi,
  terapkanPewarnaBwAi, terapkanGayaIlustrasiAi,
} = await import('../../docs/foto/ai-kreatif.js');
const { dekodeMaskerKompak } = await import('../../docs/foto/ai-subjek.js');
const { resepAwal, buatMasker, normalisasiEfek, adaEfekAktif } = await import('../../docs/foto/logika.js');
const { renderKeKanvas } = await import('../../docs/foto/mesin.js');
const { renderPanelMasker } = await import('../../docs/foto/panel-fase3.js');
const { renderPanelEfek } = await import('../../docs/foto/panel-fase4.js');
const { EN: KAMUS_EN } = await import('../../docs/core/bahasa-en.js');
const { JA: KAMUS_JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function uji(nama, fn) { fn(); lulus++; console.log(`  ✓ ${nama}`); }
console.log('Uji Studio Foto AI Lokal — Batch 4 (AI-8 Depth 3D, AI-9 Langit, AI-10 Warna B&W, AI-11 Ilustrasi):');

/* Pemandangan sintetis: atas langit biru terang, bawah darat hijau gelap + garis objek kontras */
function buatPemandangan(w = 64, h = 64) {
  const c = buatMockKanvas(w, h);
  const b = c._buf;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (y < h * 0.45) {
        /* Langit biru cerah + sedikit garis papan catur di kiri untuk menguji blur */
        const strip = (x % 4 < 2) ? 18 : -18;
        b[i] = Math.min(255, Math.max(0, 120 + strip));
        b[i + 1] = Math.min(255, Math.max(0, 175 + strip));
        b[i + 2] = Math.min(255, Math.max(0, 235));
      } else {
        /* Daratan hijau gelap + objek merah tajam di depan */
        const depan = (x >= 24 && x < 40 && y >= 42 && y < 58);
        b[i] = depan ? 210 : 42;
        b[i + 1] = depan ? 60 : 105;
        b[i + 2] = depan ? 55 : 46;
      }
      b[i + 3] = 255;
    }
  }
  return c;
}

uji('1. Katalog AI Lengkap — 11/11 Model Bagian A berstatus siap: true', () => {
  const modelFoto = KATALOG_AI_MODEL.filter(m => !m.modul || m.modul === 'foto');
  assert.equal(modelFoto.length, 11);
  const belum = KATALOG_AI_MODEL.filter(m => !m.siap);
  assert.equal(belum.length, 0, `Semua 11 model AI Bagian A harus aktif, tersisa: ${belum.map(m => m.id)}`);
});

uji('2. AI-8 Depth 3D — Peta kedalaman, Lens Blur 3D, & Kabut 3D atmosfer', () => {
  const src = buatPemandangan(64, 64);
  const { maskKompak } = deteksiDepthLokal(src);
  assert.ok(maskKompak.startsWith('hm1:'));
  const m = dekodeMaskerKompak(maskKompak);
  const atas = m.data[2 * m.w + (m.w >> 1)];
  const bawah = m.data[(m.h - 4) * m.w + (m.w >> 1)];
  assert.ok(bawah > atas + 50, `Kedalaman bawah (${bawah}) harus jauh lebih tinggi dari atas (${atas})`);

  /* Uji Kabut 3D menerangkan bagian latar jauh (atas) jauh lebih banyak dari depan (bawah) */
  const k = buatPemandangan(64, 64);
  const atasSblm = k._buf[(4 * 64 + 32) * 4];
  const bwhSblm = k._buf[(52 * 64 + 32) * 4];
  terapkanDepth3dAi(k, { aiDepthMask: maskKompak, aiDepthBlur: 60, aiDepthFokus: 90, aiDepthKabut: 85 });
  const atasSsd = k._buf[(4 * 64 + 32) * 4];
  const bwhSsd = k._buf[(52 * 64 + 32) * 4];
  assert.ok(atasSsd > atasSblm + 20, `Kabut 3D harus mencerahkan latar jauh (${atasSblm} -> ${atasSsd})`);
  assert.ok(Math.abs(bwhSsd - bwhSblm) < 25, `Objek fokus depan tidak boleh tertutup kabut (${bwhSblm} -> ${bwhSsd})`);
});

uji('3. AI-9 Select Sky & Sky Replacement — deteksi langit, ganti langit Senja, & Auto Sky Mask', () => {
  const src = buatPemandangan(64, 64);
  const { maskKompak } = deteksiLangitLokal(src);
  assert.ok(maskKompak.startsWith('hm1:'));
  const m = dekodeMaskerKompak(maskKompak);
  assert.ok(m.data[4 * m.w + (m.w >> 1)] > 200, 'Area langit atas harus terdeteksi');
  assert.ok(m.data[(m.h - 6) * m.w + 8] < 30, 'Area darat bawah tidak boleh terdeteksi sebagai langit');

  /* Ganti langit ke Senja Emas -> kanal merah di langit bawah naik drastis */
  const k = buatPemandangan(64, 64);
  const rLangitSblm = k._buf[(22 * 64 + 32) * 4];
  terapkanLangitAi(k, { aiLangitMask: maskKompak, aiLangitPreset: 'senja', aiLangitKuat: 90 });
  const rLangitSsd = k._buf[(22 * 64 + 32) * 4];
  assert.ok(rLangitSsd > rLangitSblm + 35, `Senja Emas harus membuat langit hangat kemerahan (${rLangitSblm} -> ${rLangitSsd})`);

  /* Auto Sky Mask di renderKeKanvas */
  const r = resepAwal();
  r.efek.aiLangitMask = maskKompak;
  r.masker.push(buatMasker('langit', { exposure: -60 }));
  const out = buatMockKanvas(64, 64);
  renderKeKanvas(src, r, out);
  const bSkyAsli = src._buf[(6 * 64 + 32) * 4 + 2];
  const bSkyMask = out._buf[(6 * 64 + 32) * 4 + 2];
  assert.ok(bSkyMask < bSkyAsli - 30, `Masker Langit AI exposure -60 harus menggelapkan langit (${bSkyAsli} -> ${bSkyMask})`);
});

uji('4. AI-10 Pewarna Foto Hitam-Putih — grayscale murni berubah berwarna semantik', () => {
  const bw = buatMockKanvas(64, 64);
  for (let y = 0; y < 64; y++) {
    const lum = y < 24 ? 190 : (y > 40 ? 95 : 130);
    for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4;
      bw._buf[i] = bw._buf[i + 1] = bw._buf[i + 2] = lum; bw._buf[i + 3] = 255;
    }
  }
  terapkanPewarnaBwAi(bw, 95);
  const topI = (4 * 64 + 32) * 4;
  const botI = (54 * 64 + 32) * 4;
  assert.ok(bw._buf[topI + 2] > bw._buf[topI] + 15, `Zona langit B&W harus kebiruan (R=${bw._buf[topI]}, B=${bw._buf[topI + 2]})`);
  assert.ok(bw._buf[botI + 1] > bw._buf[botI + 2] + 10, `Zona darat B&W harus alami kehijauan (G=${bw._buf[botI + 1]}, B=${bw._buf[botI + 2]})`);
});

uji('5. AI-11 Gaya Ilustrasi (Anime, Ghibli, Sketsa, Minyak), UI Panel, & Kamus EN/JA', () => {
  for (const gaya of ['anime', 'ghibli', 'sketsa', 'minyak']) {
    const k = buatPemandangan(48, 48);
    const sebelum = new Uint8ClampedArray(k._buf);
    terapkanGayaIlustrasiAi(k, gaya, 85);
    let beda = 0;
    for (let i = 0; i < k._buf.length; i += 4) {
      if (Math.abs(k._buf[i] - sebelum[i]) + Math.abs(k._buf[i + 1] - sebelum[i + 1]) > 5) beda++;
    }
    assert.ok(beda > 100, `Gaya ilustrasi '${gaya}' harus memodifikasi piksel secara nyata (beda=${beda})`);
  }

  /* Normalisasi efek & adaEfekAktif */
  const e = normalisasiEfek({ aiIlustrasiJenis: 'ghibli', aiWarnaBwKuat: 40 });
  assert.equal(e.aiIlustrasiJenis, 'ghibli');
  assert.equal(adaEfekAktif(e), true);

  /* UI Panel Selektif (+ Langit AI) & Panel Efek (Artistik + Pindai & Latar) */
  const r = resepAwal();
  r.efek.aiDepthMask = 'hm1:4x4:AAAAAAAAAAAAAAAAAAAAAA==';
  r.efek.aiLangitMask = 'hm1:4x4:AAAAAAAAAAAAAAAAAAAAAA==';
  r.efek.aiLangitPreset = 'senja';
  r.efek.aiIlustrasiJenis = 'anime';

  const htmlMask = renderPanelMasker(r, { maskerId: null });
  assert.ok(htmlMask.includes('data-ft-msk-tambah="langit"'), 'Tab Selektif wajib punya tombol + Langit AI');

  const htmlArt = renderPanelEfek(r, { efekSub: 'artistik' });
  assert.ok(htmlArt.includes('data-ft-ai-ilustrasi="anime"'), 'Artistik wajib punya pilihan Anime');
  assert.ok(htmlArt.includes('data-ft-ai-ilustrasi="ghibli"'), 'Artistik wajib punya pilihan Ghibli');
  assert.ok(htmlArt.includes('data-ft-efek-sl="aiWarnaBwKuat"'), 'Artistik wajib punya slider Warnai Foto B&W AI');

  const htmlCerdas = renderPanelEfek(r, { efekSub: 'cerdas' });
  assert.ok(htmlCerdas.includes('data-ft-ai-depth'), 'Pindai & Latar wajib punya Depth 3D AI');
  assert.ok(htmlCerdas.includes('data-ft-ai-langit'), 'Pindai & Latar wajib punya Langit AI');
  assert.ok(htmlCerdas.includes('data-ft-efek-sl="aiDepthBlur"'), 'Harus punya slider Lens Blur 3D');
  assert.ok(htmlCerdas.includes('data-ft-efek-sl="aiDepthKabut"'), 'Harus punya slider Kabut 3D');
  assert.ok(htmlCerdas.includes('data-ft-ai-langit-preset="senja"'), 'Harus punya preset Senja Emas');

  /* Keseimbangan EN & JA */
  const keyEn = Object.keys(KAMUS_EN), keyJa = Object.keys(KAMUS_JA);
  assert.equal(keyEn.length, keyJa.length, `Kamus EN (${keyEn.length}) & JA (${keyJa.length}) harus seimbang!`);
  assert.ok(KAMUS_EN['Langit AI'] && KAMUS_JA['Langit AI']);
  assert.ok(KAMUS_EN['Depth 3D AI'] && KAMUS_JA['Depth 3D AI']);
  assert.ok(KAMUS_EN['Warnai Foto B&W AI'] && KAMUS_JA['Warnai Foto B&W AI']);
});

console.log(`Semua ${lulus} pengujian Studio Foto AI Lokal Batch 4 lulus!`);
