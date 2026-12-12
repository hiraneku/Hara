/* Uji Studio Foto Fase 6 — Gelombang 1 (Color Science & Darkroom Pro, F6.1–F6.6):
   - F6.1: Color Calibration (RGB Primaries Hue/Sat + Shadow Tint, neutral-preserving)
   - F6.2: Dehaze (Dark Channel Prior lokal + Mist atmosferik)
   - F6.3: B&W Channel Mixer Pro (8 saluran + 5 Toning Film)
   - F6.4: Bilateral Edge-Preserving Denoise & Sharpen Pro (Radius + Edge Masking)
   - F6.5: Koreksi Lensa (Distorsi Barrel/Pincushion Brown-Conrady & Defringe Ungu/Hijau)
   - F6.6: Clipping Warning Zebra (pratinjau saja), RGB Parade/Waveform, & Color Inspector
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
const dr = await import(`../../docs/foto/darkroom-pro.js${vq}`);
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

/* ── F6.1: Color Calibration (RGB Primaries + Shadow Tint) ── */
await uji('F6.1: Color Calibration menjaga abu-abu netral, menggeser Biru ke Teal, & Shadow Tint khusus bayangan', () => {
  const k = { shadowTint: 0, rHue: 25, rSat: 0, gHue: 0, gSat: 0, bHue: -60, bSat: 0 };
  const mat = logika.bangunMatriksKalibrasi(k);
  /* Abu-abu netral harus tetap netral */
  const [gr, gg, gb] = logika.terapkanKalibrasiPiksel(0.5, 0.5, 0.5, k, mat);
  assert.ok(Math.abs(gr - 0.5) < 0.005 && Math.abs(gg - 0.5) < 0.005 && Math.abs(gb - 0.5) < 0.005,
    `Abu-abu netral harus tetap netral, dapat (${gr},${gg},${gb})`);

  /* Biru murni dengan bHue=-60 harus bergeser ke arah teal (kanal G naik) */
  const [, bg] = logika.terapkanKalibrasiPiksel(0.1, 0.2, 0.9, k, mat);
  assert.ok(bg > 0.28, `Biru dengan bHue=-60 harus menambah kanal Hijau (teal), dapat G=${bg}`);

  /* Shadow Tint +85: menggeser bayangan gelap ke magenta, tapi highlight putih hampir tak terpengaruh */
  const ks = { shadowTint: 85, rHue: 0, rSat: 0, gHue: 0, gSat: 0, bHue: 0, bSat: 0 };
  const [sr, sg, sb] = logika.terapkanKalibrasiPiksel(0.15, 0.15, 0.15, ks);
  assert.ok(sr > sg + 0.06 && sb > sg + 0.06, 'Shadow Tint +85 harus memberi nuansa magenta di bayangan');
  const [hr, hg, hb] = logika.terapkanKalibrasiPiksel(0.97, 0.97, 0.97, ks);
  assert.ok(Math.abs(hr - hg) < 0.01 && Math.abs(hb - hg) < 0.01, 'Highlight putih tidak boleh berubah oleh Shadow Tint');

  const r = logika.normalisasiResep({ kalibrasi: k });
  assert.equal(logika.tabAktifBerisiEdit(r).hsl, true);
  assert.equal(logika.adaKalibrasiAktif(logika.resetBagianResep(r, 'hsl').kalibrasi), false);
});

/* ── F6.2: Dehaze (Dark Channel Prior & Mist) ── */
await uji('F6.2: Dehaze (+) menembus kabut & memulihkan kontras, Dehaze (-) menambah kabut lembut', () => {
  /* Adegan berkabut: objek gelap terangkat jadi (155,160,168), langit kabut (235,238,244) */
  const berkabut = buatKanvas(40, 40, (x, y) => (y < 16 ? [235, 238, 244] : [155, 160, 168]));
  const outPos = document.createElement('canvas');
  mesin.renderKeKanvas(berkabut, { dehaze: 85 }, outPos, { paksa2D: true });
  const gelapBaru = outPos.getContext('2d').getImageData(20, 32, 1, 1).data[0];
  assert.ok(gelapBaru < 115, `Dehaze +85 harus menurunkan kabut pada objek gelap (<115), dapat ${gelapBaru}`);

  const gelap = buatKanvas(24, 24, () => [50, 55, 65]);
  const outNeg = document.createElement('canvas');
  mesin.renderKeKanvas(gelap, { dehaze: -70 }, outNeg, { paksa2D: true });
  const kabutBaru = outNeg.getContext('2d').getImageData(12, 12, 1, 1).data[0];
  assert.ok(kabutBaru > 105, `Dehaze -70 harus mengangkat gelap menjadi berkabut (>105), dapat ${kabutBaru}`);
});

/* ── F6.3: B&W Channel Mixer Pro + Toning Film ── */
await uji('F6.3: B&W Pro mengatur luminansi Biru vs Merah independen + Toning Sepia & Split B&W', () => {
  const bwNetral = logika.normalisasiBw({ aktif: true, biru: -85, merah: 75, toning: 'netral' });
  const [br, bg, bb] = logika.terapkanBwProPiksel(0.1, 0.25, 0.92, bwNetral);
  const [mr, mg, mb] = logika.terapkanBwProPiksel(0.92, 0.15, 0.15, bwNetral);
  assert.ok(Math.abs(br - bg) < 0.002 && Math.abs(bg - bb) < 0.002, 'B&W Netral harus akromatik R=G=B');
  assert.ok(mr > br + 0.35, `Merah (+75) harus jauh lebih terang daripada Biru (-85): M=${mr}, B=${br}`);

  const bwSepia = logika.normalisasiBw({ aktif: true, toning: 'sepia', toningKuat: 85 });
  const [sr, sg, sb] = logika.terapkanBwProPiksel(0.5, 0.5, 0.5, bwSepia);
  assert.ok(sr > sg && sg > sb, `Toning Sepia harus hangat R>G>B, dapat (${sr},${sg},${sb})`);

  const bwSplit = logika.normalisasiBw({ aktif: true, toning: 'split', toningKuat: 90 });
  const [drR, , drB] = logika.terapkanBwProPiksel(0.15, 0.15, 0.15, bwSplit);
  const [hiR, , hiB] = logika.terapkanBwProPiksel(0.85, 0.85, 0.85, bwSplit);
  assert.ok(drB > drR && hiR > hiB, 'Split B&W harus mendinginkan bayangan & menghangatkan sorotan');
});

/* ── F6.4: Denoise Bilateral Edge-Preserving & Sharpen Pro (Radius + Masking) ── */
await uji('F6.4: Bilateral Denoise meredam grain tanpa mengaburkan tepi tajam; Sharpen Masking melindungi area rata', () => {
  /* Tepi tajam kiri(35) vs kanan(220) + noise papan catur ±18 */
  const bernoise = buatKanvas(32, 32, (x, y) => {
    const base = x < 16 ? 35 : 220;
    const n = ((x + y) % 2 === 0 ? 16 : -16);
    const v = Math.max(0, Math.min(255, base + n));
    return [v, v, v];
  });
  const outDn = document.createElement('canvas');
  mesin.renderKeKanvas(bernoise, { denoise: 80 }, outDn, { paksa2D: true });
  const ctxDn = outDn.getContext('2d');
  const pA = ctxDn.getImageData(5, 16, 1, 1).data[0];
  const pB = ctxDn.getImageData(6, 16, 1, 1).data[0];
  const sisiKiri = ctxDn.getImageData(15, 16, 1, 1).data[0];
  const sisiKanan = ctxDn.getImageData(16, 16, 1, 1).data[0];
  assert.ok(Math.abs(pA - pB) < 12, `Noise di area rata harus menyusut dari 32 menjadi <12, dapat ${Math.abs(pA - pB)}`);
  assert.ok(sisiKanan - sisiKiri > 135, `Tepi tajam harus terjaga oleh bilateral filter (>135), dapat ${sisiKanan - sisiKiri}`);

  /* Sharpen Pro dengan Masking tinggi (85): area sedikit bernoise (selisih 4) tidak disentuh, tepi tajam (selisih 140) dipertajam */
  const ujiSharp = buatKanvas(36, 20, (x) => (x < 18 ? (x % 2 === 0 ? [80, 80, 80] : [84, 84, 84]) : [210, 210, 210]));
  const outSh = document.createElement('canvas');
  mesin.renderKeKanvas(ujiSharp, { sharpen: 90, sharpenRadius: 12, sharpenMask: 85 }, outSh, { paksa2D: true });
  const ctxSh = outSh.getContext('2d');
  const rata = ctxSh.getImageData(5, 10, 1, 1).data[0];
  const tepiT = ctxSh.getImageData(18, 10, 1, 1).data[0];
  assert.ok(Math.abs(rata - 84) <= 1, `Area halus harus dilindungi oleh Sharpen Masking, dapat ${rata}`);
  assert.ok(tepiT > 220, `Tepi kontras tinggi harus tetap dipertajam (>220), dapat ${tepiT}`);
});

/* ── F6.5: Koreksi Lensa (Distorsi & Defringe) ── */
await uji('F6.5: Distorsi Lensa melengkung tanpa tepi hitam & Defringe meredam fringing ungu khusus di tepi', () => {
  /* Tepi hitam(20)-putih(240) dengan fringing ungu di x=15, dan blok ungu solid bukan-tepi di x=2..6 */
  const imgFr = buatKanvas(32, 20, (x) => {
    if (x >= 2 && x <= 7) return [205, 55, 210];
    if (x < 15) return [20, 20, 20];
    if (x === 15) return [215, 45, 220];
    return [240, 240, 240];
  });
  const outDf = document.createElement('canvas');
  mesin.renderKeKanvas(imgFr, { lensa: { distorsi: 0, defringe: 95 } }, outDf, { paksa2D: true });
  const ctxDf = outDf.getContext('2d');
  const tepi = ctxDf.getImageData(15, 10, 1, 1).data;
  const solid = ctxDf.getImageData(5, 10, 1, 1).data;
  assert.ok((tepi[0] - tepi[1]) < 65, `Fringing ungu di tepi harus teredam drastis, dapat RGB=(${tepi[0]},${tepi[1]},${tepi[2]})`);
  assert.ok((solid[0] - solid[1]) > 130, `Warna ungu solid bukan-tepi harus tetap utuh, dapat RGB=(${solid[0]},${solid[1]},${solid[2]})`);

  /* Distorsi lensa +40 tidak boleh meninggalkan pojok transparan/hitam */
  const warna = buatKanvas(30, 30, () => [120, 160, 200]);
  const outDist = dr.terapkanDistorsiLensaKeKanvas(warna, 40);
  assert.ok(outDist && outDist.width === 30);
  const pojok = outDist.getContext('2d').getImageData(0, 0, 1, 1).data;
  assert.ok(pojok[0] > 100 && pojok[3] === 255, 'Auto-scale distorsi harus menjaga pojok tetap terisi tanpa bingkai hitam');
});

/* ── F6.6: Clipping Warning Zebra, RGB Parade / Waveform, & Color Inspector ── */
await uji('F6.6: Zebra Clipping hanya muncul di pratinjau, Parade/Waveform valid, & Color Inspector presisi', () => {
  const src = buatKanvas(20, 20, (x) => (x < 6 ? [1, 1, 1] : (x > 13 ? [254, 254, 254] : [120, 140, 160])));
  const prevZebra = document.createElement('canvas');
  mesin.renderKeKanvas(src, {}, prevZebra, { paksa2D: true, tampilClipping: true });
  const zCtx = prevZebra.getContext('2d');
  const crushed = zCtx.getImageData(2, 10, 1, 1).data;
  const blown = zCtx.getImageData(17, 10, 1, 1).data;
  assert.deepEqual([crushed[0], crushed[1], crushed[2]], [37, 99, 235], 'Piksel hitam pekat harus disorot Biru Zebra');
  assert.deepEqual([blown[0], blown[1], blown[2]], [255, 42, 42], 'Piksel putih pecah harus disorot Merah Zebra');

  /* Tanpa opsi tampilClipping (ekspor): piksel asli tidak berubah */
  const ekspor = document.createElement('canvas');
  mesin.renderKeKanvas(src, {}, ekspor, { paksa2D: true });
  const eBlown = ekspor.getContext('2d').getImageData(17, 10, 1, 1).data;
  assert.deepEqual([eBlown[0], eBlown[1], eBlown[2]], [254, 254, 254]);

  const scope = dr.hitungParadeDanWaveform(src, 20, 16);
  assert.ok(scope && scope.maxRgb > 0 && scope.maxL > 0);

  const info = dr.rgbKeInfoWarna(239, 68, 68);
  assert.equal(info.hex, '#EF4444');
  assert.equal(info.rgbTeks, 'RGB(239, 68, 68)');
  assert.equal(info.h, 0);
  const infoHijau = dr.rgbKeInfoWarna(34, 197, 94);
  assert.ok(infoHijau.h >= 135 && infoHijau.h <= 150, `Hue hijau harus sekitar 142°, dapat ${infoHijau.h}°`);
});

/* ── UI & i18n Fase 6 Gelombang 1 ── */
await uji('UI & i18n Fase 6A: Panel Kalibrasi & B&W Pro lengkap + seluruh kamus EN/JA seimbang', () => {
  const r = logika.normalisasiResep({ bw: { aktif: true, toning: 'sepia' } });
  const hKal = panelPro.renderPanelHsl(r, { hslMode: 'kalibrasi', kalPrimer: 'b' });
  assert.ok(hKal.includes('data-ft-kal-preset="teal-orange"') && hKal.includes('data-ft-kal="bHue"'));
  const hBw = panelPro.renderPanelHsl(r, { hslMode: 'bw', bwSaluran: 'biru' });
  assert.ok(hBw.includes('data-ft-bw-toggle') && hBw.includes('data-ft-bw-toning="selenium"') && hBw.includes('data-ft-bw-sl="toningKuat"'));

  const kunci = [
    'Kalibrasi', 'B&W Pro', 'Teal & Orange', 'Moody Film', 'Tint Bayangan',
    'Dehaze', 'Denoise', 'Radius Tajam', 'Masking Tajam', 'Distorsi Lensa', 'Defringe',
    'Selenium', 'Platinum', 'Split B&W', 'RGB Parade', 'Waveform',
    'Peringatan Clipping (Zebra)', 'Inspektor Warna (HEX / RGB / HSL)',
  ];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto Fase 6A (Darkroom Pro): ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
