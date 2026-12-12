/* Uji Studio Foto AI Lokal On-Demand — Batch 2 (Potret Multi-Bagian, Wajah, & Smart Crop):
   - AI-2: Deteksi Multi-Wajah (2 wajah), Masker Kulit/Wajah/Rambut, Auto Sensor Wajah, & Auto Red-Eye
   - AI-2 Render Non-Destruktif: Soft Skin AI, Terangkan Wajah, & Ganti Warna Rambut (luminance-preserving)
   - AI-3: Deteksi Fokus & Auto Smart Crop (menjaga subjek di sisi kanan tetap utuh pada rasio 1:1)
   - Integrasi UI (Tab Retouch -> Wajah AI) & Keseimbangan Kamus EN/JA */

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

const verMatch = fs.readFileSync('docs/foto/ai-wajah-objek.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const aiManajer = await import(`../../docs/foto/ai-manajer.js${vq}`);
const aiWajah = await import(`../../docs/foto/ai-wajah-objek.js${vq}`);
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

/* Foto grup 2 wajah dengan rambut gelap di atas dahi, tekstur kulit sedikit berbintik, & pupil merah */
const fotoGrup = buatKanvas(120, 90, (x, y) => {
  /* Wajah 1 di kiri (34, 48), Wajah 2 di kanan (86, 48) */
  for (const cx of [34, 86]) {
    /* Rambut coklat gelap di mahkota atas wajah */
    if (Math.hypot((x - cx) / 14, (y - 31) / 10) <= 1 && y < 38) return [52, 42, 38];
    /* Elips kulit wajah */
    if (Math.hypot((x - cx) / 11, (y - 48) / 13) <= 1) {
      /* Pupil mata merah akibat flash pada wajah 1 */
      if (cx === 34 && (Math.hypot(x - 30, y - 44) <= 1.6 || Math.hypot(x - 38, y - 44) <= 1.6)) {
        return [225, 25, 25];
      }
      /* Sedikit grain bintik pada pipi untuk uji Soft Skin */
      const noise = ((x + y) % 2 === 0) ? 10 : -10;
      return [198 + noise, 146 + noise, 120 + noise];
    }
  }
  return [170, 205, 235]; /* Latar biru cerah */
});

let potretHasil = null;

await uji('AI-2 Deteksi Multi-Wajah, Auto Sensor Wajah, & Auto Red-Eye 1-Ketuk', async () => {
  assert.equal(aiManajer.cariInfoModel('face-portrait')?.siap, true);
  assert.equal(aiManajer.cariInfoModel('smart-crop-obj')?.siap, true);

  potretHasil = await aiWajah.deteksiWajahDanPotret(fotoGrup, { paksaLokal: true });
  assert.equal(potretHasil.daftarWajah.length, 2, `Harus mendeteksi 2 wajah, dapat ${potretHasil.daftarWajah.length}`);
  assert.ok(potretHasil.maskKulit.startsWith('hm1:'));
  assert.ok(potretHasil.maskWajah.startsWith('hm1:'));
  assert.ok(potretHasil.maskRambut.startsWith('hm1:'));

  const gores = logika.normalisasiGoresan(aiWajah.buatGoresanSensorWajah(potretHasil.daftarWajah, 'sensor-mosaic', 75));
  assert.equal(gores.length, 2);
  assert.equal(gores[0].jenis, 'sensor-mosaic');

  const redeyes = aiWajah.deteksiTitikRedEyePadaWajah(fotoGrup, potretHasil.daftarWajah);
  assert.ok(redeyes.length >= 2, `Harus mendeteksi 2 mata merah, dapat ${redeyes.length}`);
  assert.equal(redeyes[0].jenis, 'redeye');
});

await uji('AI-2 Render Non-Destruktif: Soft Skin AI, Terangkan Wajah, & Ganti Warna Rambut', () => {
  /* 1. Terangkan Wajah */
  const outTerang = document.createElement('canvas');
  mesin.renderKeKanvas(fotoGrup, {
    efek: { aiWajahMask: potretHasil.maskWajah, aiTerangWajah: 75 },
  }, outTerang, { paksa2D: true });
  const cT = outTerang.getContext('2d');
  const pxWajahAsli = fotoGrup.getContext('2d').getImageData(86, 48, 1, 1).data;
  const pxWajahBaru = cT.getImageData(86, 48, 1, 1).data;
  const pxLatarBaru = cT.getImageData(4, 4, 1, 1).data;
  assert.ok(pxWajahBaru[0] > pxWajahAsli[0] + 22, `Wajah harus lebih terang: ${pxWajahAsli[0]} -> ${pxWajahBaru[0]}`);
  assert.equal(pxLatarBaru[0], 170, 'Latar luar wajah harus tetap utuh');

  /* 2. Ganti Warna Rambut ke Ungu #7c3aed */
  const outRambut = document.createElement('canvas');
  mesin.renderKeKanvas(fotoGrup, {
    efek: { aiRambutMask: potretHasil.maskRambut, aiRambutWarna: '#7c3aed', aiRambutKuat: 90 },
  }, outRambut, { paksa2D: true });
  const pxRmb = outRambut.getContext('2d').getImageData(86, 28, 1, 1).data;
  assert.ok(pxRmb[2] > pxRmb[1] + 20, `Rambut harus berubah ke ungu (B > G): ${[...pxRmb]}`);

  /* 3. Auto Soft Skin meredam bintik pipi */
  const outSkin = document.createElement('canvas');
  mesin.renderKeKanvas(fotoGrup, {
    efek: { aiKulitMask: potretHasil.maskKulit, aiSoftSkin: 90 },
  }, outSkin, { paksa2D: true });
  const cS = outSkin.getContext('2d');
  const bedaAsli = Math.abs(
    fotoGrup.getContext('2d').getImageData(86, 52, 1, 1).data[0] -
    fotoGrup.getContext('2d').getImageData(87, 52, 1, 1).data[0]
  );
  const bedaBaru = Math.abs(
    cS.getImageData(86, 52, 1, 1).data[0] -
    cS.getImageData(87, 52, 1, 1).data[0]
  );
  assert.ok(bedaBaru < bedaAsli * 0.5, `Soft Skin harus menghaluskan bintik pipi: ${bedaAsli} -> ${bedaBaru}`);
});

await uji('AI-3 Smart Crop AI: memotong foto lanskap 200×100 ke 1:1 mengikuti subjek di sisi kanan', async () => {
  const fotoKanan = buatKanvas(200, 100, (x, y) => {
    /* Wajah/subjek berada di sisi kanan (cx=160, cy=46) -> nx=0.80 */
    if (Math.hypot((x - 160) / 14, (y - 46) / 16) <= 1) return [205, 148, 118];
    return [45, 70, 95];
  });
  const res = await aiWajah.deteksiObjekDanSmartCrop(fotoKanan, '1:1', 1, { paksaLokal: true });
  assert.ok(Math.abs(res.crop.w - 0.5) < 0.02 && Math.abs(res.crop.h - 1) < 0.02, 'Rasio 1:1 pada 200×100 harus w=0.5, h=1');
  assert.ok(res.crop.x >= 0.45, `Crop harus bergeser ke kanan menjaga subjek (nx=0.80), dapat x=${res.crop.x}`);
  assert.ok(res.crop.x <= 0.74 && res.crop.x + res.crop.w >= 0.86, 'Subjek kanan harus utuh di dalam area crop');
});

await uji('UI & i18n AI Batch 2: Sub-tab Wajah AI di Retouch + kamus EN/JA seimbang persis', () => {
  const r = logika.resepAwal();
  r.efek.aiWajahMask = potretHasil.maskWajah;
  const html = panelF3.renderPanelRetouch(r, { retouchSub: 'wajah-ai' });
  assert.ok(html.includes('data-ft-ai-potret="deteksi"'));
  assert.ok(html.includes('data-ft-ai-potret="sensor-mosaic"'));
  assert.ok(html.includes('data-ft-ai-potret="auto-redeye"'));
  assert.ok(html.includes('data-ft-efek-sl="aiSoftSkin"'));

  const kunci = ['Wajah AI', 'Smart Crop AI', 'Soft Skin AI', 'Terangkan Wajah', 'Warna Rambut', 'Sensor Mozaik Wajah', 'Auto Red-Eye'];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto AI Lokal Batch 2 (Wajah AI, Potret Multi-Bagian, & Smart Crop): ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
