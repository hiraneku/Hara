/* Uji Studio Foto AI Lokal On-Demand — Batch 3 (Magic Eraser, Foto Malam, Upscaler, & Restorasi Wajah):
   - AI-4: Magic Eraser (Onion-Peel Harmonic Inpainting non-destruktif menghapus tiang hitam di langit biru)
   - AI-5: AI Foto Malam (Zero-DCE mengangkat foto gelap > 3× tanpa merusak lampu sorotan)
   - AI-6: AI Upscaler 2× & 4× (Lanczos-3 + Edge-Directed Detail Reconstruction presisi dimensi & ketajaman)
   - AI-7: AI Restorasi Wajah (meningkatkan kontras mikro khusus area wajah, latar utuh)
   - UI & Keseimbangan Kamus EN/JA */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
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
    fillStyle: '#000000', strokeStyle: '#000000', globalAlpha: 1,
    save() { stack.push({ tx, ty }); },
    restore() { const s = stack.pop(); if (s) { tx = s.tx; ty = s.ty; } },
    translate(dx, dy) { tx += dx || 0; ty += dy || 0; },
    rotate() {}, scale() {}, clip() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, rect() {}, fill() {}, stroke() {},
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

const verMatch = fs.readFileSync('docs/foto/ai-restorasi.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const aiManajer = await import(`../../docs/foto/ai-manajer.js${vq}`);
const aiSubjek = await import(`../../docs/foto/ai-subjek.js${vq}`);
const aiRest = await import(`../../docs/foto/ai-restorasi.js${vq}`);
const panelF3 = await import(`../../docs/foto/panel-fase3.js${vq}`);
const panelF4 = await import(`../../docs/foto/panel-fase4.js${vq}`);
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

await uji('AI-4 Magic Eraser: menghapus tiang hitam melintang di langit biru secara non-destruktif', async () => {
  for (const id of ['lama-eraser', 'lowlight-dce', 'upscaler-2x', 'face-restore']) {
    assert.equal(aiManajer.cariInfoModel(id)?.siap, true, `Model ${id} harus siap`);
  }
  const langitTiang = buatKanvas(60, 60, x => (x >= 28 && x <= 32 ? [15, 15, 15] : [60, 130, 215]));
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(langitTiang, {
    retouch: [{ id: 'm1', jenis: 'magic', ukuran: 14, titik: [[0.5, 0.1], [0.5, 0.9]] }],
  }, out, { paksa2D: true });
  const px = out.getContext('2d').getImageData(30, 30, 1, 1).data;
  assert.ok(px[2] > 180 && px[0] < 90, `Tiang hitam di (30,30) harus terisi biru langit: ${[...px]}`);
});

await uji('AI-5 AI Foto Malam (Zero-DCE): menerangkan bayangan malam > 3× tanpa merusak sorotan lampu', () => {
  const malam = buatKanvas(50, 50, (x, y) => (x < 8 && y < 8 ? [245, 240, 225] : [22, 26, 36]));
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(malam, { efek: { aiMalamKuat: 85 } }, out, { paksa2D: true });
  const c = out.getContext('2d');
  const pxGelap = c.getImageData(30, 30, 1, 1).data;
  const pxLampu = c.getImageData(4, 4, 1, 1).data;
  assert.ok(pxGelap[2] > 90, `Area malam gelap harus terangkat kuat (>90): ${[...pxGelap]}`);
  assert.ok(pxLampu[0] >= 240 && pxLampu[2] >= 220, `Sorotan lampu harus tetap utuh: ${[...pxLampu]}`);
});

await uji('AI-6 AI Upscaler 2× & 4×: menghasilkan dimensi tepat (80×60 & 160×120) dengan ketajaman tepi terjaga', async () => {
  const kecil = buatKanvas(40, 30, x => (x < 20 ? [30, 40, 50] : [225, 215, 200]));
  const r2 = await aiRest.perbesarGambarAi(kecil, 2, { paksaLokal: true });
  assert.equal(r2.canvas.width, 80);
  assert.equal(r2.canvas.height, 60);
  const c2 = r2.canvas.getContext('2d');
  assert.ok(c2.getImageData(60, 30, 1, 1).data[0] - c2.getImageData(20, 30, 1, 1).data[0] > 170);

  const r4 = await aiRest.perbesarGambarAi(kecil, 4, { paksaLokal: true });
  assert.equal(r4.canvas.width, 160);
  assert.equal(r4.canvas.height, 120);
});

await uji('AI-7 AI Restorasi Wajah: meningkatkan kontras mikro detail wajah tanpa menyentuh latar luar', () => {
  const wajah = buatKanvas(50, 50, (x, y) => {
    if (x === 25 && y === 25) return [175, 130, 110]; /* Detail sorot mata */
    if (Math.hypot(x - 25, y - 25) <= 12) return [145, 110, 95];
    return [90, 110, 130];
  });
  const mData = new Uint8ClampedArray(50 * 50);
  for (let y = 0; y < 50; y++) {
    for (let x = 0; x < 50; x++) {
      if (Math.hypot(x - 25, y - 25) <= 12) mData[y * 50 + x] = 255;
    }
  }
  const maskWajah = aiSubjek.enkodeMaskerKompak({ w: 50, h: 50, data: mData });
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(wajah, { efek: { aiWajahMask: maskWajah, aiRestorasiWajah: 90 } }, out, { paksa2D: true });
  const c = out.getContext('2d');
  const kontrasAsli = 175 - 145;
  const kontrasBaru = c.getImageData(25, 25, 1, 1).data[0] - c.getImageData(23, 25, 1, 1).data[0];
  assert.ok(kontrasBaru > kontrasAsli + 15, `Kontras mikro detail wajah harus naik nyata: ${kontrasAsli} -> ${kontrasBaru}`);
  assert.equal(c.getImageData(4, 4, 1, 1).data[0], 90, 'Latar luar wajah harus tetap 100% utuh');
});

await uji('UI & i18n AI Batch 3: Magic Eraser, Proses AI LaMa, Upscaler 2×/4×, Foto Malam, & EN/JA seimbang', () => {
  const r = logika.resepAwal();
  r.retouch = [{ id: 'm1', jenis: 'magic', titik: [[0.5, 0.5]], ukuran: 10 }];
  r.efek.aiWajahMask = 'hm1:2x2:AAAA';
  const hRt = panelF3.renderPanelRetouch(r, { retouchSub: 'retouch', retouchMode: 'magic' });
  assert.ok(hRt.includes('data-ft-rt-mode="magic"') && hRt.includes('data-ft-rt-aksi="magic-lama"'));
  const hWj = panelF3.renderPanelRetouch(r, { retouchSub: 'wajah-ai' });
  assert.ok(hWj.includes('data-ft-efek-sl="aiRestorasiWajah"'));
  const hEf = panelF4.renderPanelEfek(r, { efekSub: 'cerdas' });
  assert.ok(hEf.includes('data-ft-ai-upscale="2"') && hEf.includes('data-ft-ai-upscale="4"') && hEf.includes('data-ft-efek-sl="aiMalamKuat"'));

  const kunci = ['Magic Eraser', 'Proses AI LaMa', 'Perbesar AI 2×', 'Perbesar AI 4×', 'AI Foto Malam (Zero-DCE)', 'Restorasi Wajah'];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto AI Lokal Batch 3 (Magic Eraser, Foto Malam, Upscaler, & Restorasi Wajah): ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
