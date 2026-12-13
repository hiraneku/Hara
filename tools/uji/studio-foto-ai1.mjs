/* Uji Studio Foto AI Lokal On-Demand — Batch 1 (F6.20):
   - Pusat Model AI On-Demand (katalog 11 model Bagian A, cache lokal 1x unduh tanpa konfirmasi -> offline berikutnya, hapus cache, dialog UI)
   - Segmentasi Subjek Cerdas (deteksi subjek vs latar kompleks + roundtrip format kompak hm1:)
   - 4 Fitur Non-Destruktif di mesin.js:
     1) Hapus Latar (PNG transparan) & Ganti Warna/Gradien
     2) Portrait Bokeh Otomatis AI (latar buram, subjek tajam)
     3) Auto Subject / Background Mask di tab Selektif (termasuk Color Pop Subjek)
     4) Teks di Belakang Subjek (Depth Text)
   - Integrasi UI (Panel Efek, Selektif, Teks) & Keseimbangan Kamus EN/JA */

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
  const parseWarna = hex => {
    const s = String(hex || '#ffffff').replace('#', '');
    if (s.length !== 6) return [255, 255, 255];
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const ctx = {
    canvas,
    fillStyle: '#ffffff',
    strokeStyle: '#000000',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    save() { stack.push({ tx, ty, fillStyle: ctx.fillStyle, globalAlpha: ctx.globalAlpha }); },
    restore() {
      const s = stack.pop();
      if (s) { tx = s.tx; ty = s.ty; ctx.fillStyle = s.fillStyle; ctx.globalAlpha = s.globalAlpha; }
    },
    translate(dx, dy) { tx += dx || 0; ty += dy || 0; },
    rotate() {}, scale() {}, clip() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, rect() {},
    fill() {}, stroke() {},
    measureText(t) { return { width: String(t || '').length * 10 }; },
    clearRect() { sinkron(); buf.fill(0); },
    fillRect(rx, ry, rw, rh) {
      sinkron();
      const [r, g, b] = parseWarna(ctx.fillStyle);
      const x0 = Math.max(0, Math.floor((rx || 0) + tx));
      const y0 = Math.max(0, Math.floor((ry || 0) + ty));
      const x1 = Math.min(w, Math.ceil((rx || 0) + tx + (rw || w)));
      const y1 = Math.min(h, Math.ceil((ry || 0) + ty + (rh || h)));
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 4;
          buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
        }
      }
    },
    /* Mock fillText menulis pita piksel padat di sekitar (tx, ty) agar uji Depth Text nyata di piksel */
    fillText(_t, x, y) {
      sinkron();
      const [r, g, b] = parseWarna(ctx.fillStyle);
      const cy = Math.round(ty + (y || 0));
      for (let py = Math.max(0, cy - 6); py <= Math.min(h - 1, cy + 6); py++) {
        for (let px = 0; px < w; px++) {
          const i = (py * w + px) * 4;
          buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
        }
      }
    },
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

const verMatch = fs.readFileSync('docs/foto/ai-manajer.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const aiManajer = await import(`../../docs/foto/ai-manajer.js${vq}`);
const aiSubjek = await import(`../../docs/foto/ai-subjek.js${vq}`);
const panelF4 = await import(`../../docs/foto/panel-fase4.js${vq}`);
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

/* ── 1. Pusat Model AI On-Demand ── */
await uji('AI-Manajer: katalog 11 model Bagian A, auto-unduh 1x tanpa konfirmasi -> pemakaian ke-2 100% cache offline', async () => {
  const modelFoto = aiManajer.KATALOG_AI_MODEL.filter(m => !m.modul || m.modul === 'foto');
  assert.equal(modelFoto.length, 11);
  await aiManajer.hapusSemuaModel();

  let fetchCount = 0;
  const dummyModel = new Uint8Array(4096).fill(42);
  globalThis.fetch = async () => {
    fetchCount++;
    return {
      ok: true,
      headers: { get: () => String(dummyModel.byteLength) },
      async arrayBuffer() { return dummyModel.buffer; },
    };
  };

  const fase1 = [];
  const buf1 = await aiManajer.pastikanModelSiap('rmbg-1.4', p => fase1.push(p.fase));
  assert.equal(buf1.byteLength, 4096);
  assert.equal(fetchCount, 1, 'Pemakaian pertama harus mengunduh otomatis tepat 1x');
  assert.ok(fase1.includes('unduh'));

  const fase2 = [];
  const buf2 = await aiManajer.pastikanModelSiap('rmbg-1.4', p => fase2.push(p.fase));
  assert.equal(buf2.byteLength, 4096);
  assert.equal(fetchCount, 1, 'Pemakaian kedua harus 100% dari cache lokal tanpa fetch ulang');
  assert.ok(fase2.includes('cache'));

  const st = await aiManajer.daftarStatusModel();
  assert.equal(st.jumlahTersimpan, 1);
  assert.equal(st.totalByte, 4096);

  await aiManajer.bukaDialogPusatAi();
  const modal = document.getElementById('ft-modal');
  assert.ok(modal && modal.querySelector('[data-ft-ai-hapus="rmbg-1.4"]'), 'Dialog Pusat AI harus tampilkan status tersimpan & tombol Hapus');

  await aiManajer.hapusSemuaModel();
  const stKosong = await aiManajer.daftarStatusModel();
  assert.equal(stKosong.totalByte, 0);
});

/* ── 2. Segmentasi Subjek + Roundtrip Kompak ── */
const fotoSubjek = buatKanvas(80, 80, (x, y) => {
  /* Subjek merah hangat di tengah (radius 18), latar gradien biru-hijau di sekitar */
  if (Math.hypot(x - 40, y - 40) <= 18) return [225, 55, 45];
  return [45 + Math.round(x * 0.4), 115 + Math.round(y * 0.4), 205];
});

let maskKompakUji = '';
await uji('F6.20 Segmentasi Subjek: deteksi subjek vs latar bergradasi & roundtrip hm1: valid', async () => {
  const det = await aiSubjek.deteksiSubjekCerdas(fotoSubjek, { paksaLokal: true });
  assert.ok(det.maskKompak.startsWith('hm1:'));
  maskKompakUji = det.maskKompak;

  const dek = aiSubjek.dekodeMaskerKompak(maskKompakUji);
  assert.ok(dek && dek.w > 0 && dek.h > 0);
  const tengah = dek.data[Math.floor(dek.h / 2) * dek.w + Math.floor(dek.w / 2)];
  const pojok = dek.data[0];
  assert.ok(tengah > 200, `Pusat subjek harus alpha > 200, dapat ${tengah}`);
  assert.ok(pojok < 35, `Pojok latar harus alpha < 35, dapat ${pojok}`);

  const norm = logika.normalisasiEfek({ aiSubjekMask: maskKompakUji, aiSubjekMode: 'hapus' });
  assert.equal(norm.aiSubjekMask, maskKompakUji);
  assert.equal(logika.adaEfekAktif(norm), true);
});

/* ── 3. Hapus Latar (PNG) & Ganti Warna Latar ── */
await uji('F6.20 Hapus & Ganti Latar: transparan PNG dan warna solid menjaga subjek tetap utuh', () => {
  const outHapus = document.createElement('canvas');
  mesin.renderKeKanvas(fotoSubjek, {
    efek: { aiSubjekMask: maskKompakUji, aiSubjekMode: 'hapus', aiSubjekFeather: 0 },
  }, outHapus, { paksa2D: true });
  const cH = outHapus.getContext('2d');
  assert.ok(cH.getImageData(40, 40, 1, 1).data[3] > 210, 'Subjek harus tetap solid');
  assert.ok(cH.getImageData(2, 2, 1, 1).data[3] < 35, 'Latar harus transparan');

  const outWarna = document.createElement('canvas');
  mesin.renderKeKanvas(fotoSubjek, {
    efek: { aiSubjekMask: maskKompakUji, aiSubjekMode: 'warna', aiSubjekWarna: '#10b981', aiSubjekFeather: 0 },
  }, outWarna, { paksa2D: true });
  const cW = outWarna.getContext('2d');
  const pxBg = cW.getImageData(2, 2, 1, 1).data;
  const pxSub = cW.getImageData(40, 40, 1, 1).data;
  assert.ok(pxBg[1] > 160 && pxBg[0] < 60, `Latar harus berubah jadi hijau #10b981, dapat ${[...pxBg]}`);
  assert.ok(pxSub[0] > 190, `Subjek merah harus utuh, dapat ${[...pxSub]}`);
});

/* ── 4. Portrait Bokeh AI ── */
await uji('F6.20 Portrait Bokeh AI: mengaburkan latar berpola tajam tanpa mengaburkan pusat subjek', () => {
  /* Latar belang kontras tinggi (hitam/putih 2px), subjek merah dengan garis putih di pusat */
  const fotoPola = buatKanvas(80, 80, (x, y) => {
    if (Math.hypot(x - 40, y - 40) <= 18) return (x === 40 ? [250, 250, 250] : [220, 40, 40]);
    return ((x >> 1) & 1) ? [230, 230, 230] : [25, 25, 25];
  });
  const outBokeh = document.createElement('canvas');
  mesin.renderKeKanvas(fotoPola, {
    efek: { aiSubjekMask: maskKompakUji, aiSubjekMode: 'bokeh', aiSubjekBokeh: 80, aiSubjekFeather: 0 },
  }, outBokeh, { paksa2D: true });
  const ctxB = outBokeh.getContext('2d');
  /* Kontras antara x=4 & x=6 di latar atas (y=6) harus turun jauh dari 205 -> < 70 */
  const bgA = ctxB.getImageData(4, 6, 1, 1).data[0];
  const bgB = ctxB.getImageData(6, 6, 1, 1).data[0];
  assert.ok(Math.abs(bgA - bgB) < 70, `Latar harus diburamkan bokeh: beda=${Math.abs(bgA - bgB)}`);
  /* Garis putih tajam di pusat subjek (x=40, y=40) tetap kontras tinggi terhadap tetangganya (x=38) */
  const subPutih = ctxB.getImageData(40, 40, 1, 1).data[1];
  const subMerah = ctxB.getImageData(38, 40, 1, 1).data[1];
  assert.ok(subPutih - subMerah > 150, `Detail subjek harus tetap tajam: putih=${subPutih}, merah=${subMerah}`);
});

/* ── 5. Auto Subject / Background Mask (Color Pop Subjek) & Teks di Belakang Subjek (Depth Text) ── */
await uji('F6.20 Auto Subject/Background Mask (Color Pop) & Teks di Belakang Subjek (Depth Text)', () => {
  /* Color Pop Subjek via masker Selektif jenis 'latar' saturation=-100 */
  const outPop = document.createElement('canvas');
  mesin.renderKeKanvas(fotoSubjek, {
    efek: { aiSubjekMask: maskKompakUji, aiSubjekMode: 'asli' },
    masker: [logika.buatMasker('latar', { saturation: -100 })],
  }, outPop, { paksa2D: true });
  const cP = outPop.getContext('2d');
  const pxBg = cP.getImageData(4, 4, 1, 1).data;
  const pxSub = cP.getImageData(40, 40, 1, 1).data;
  assert.ok(Math.abs(pxBg[0] - pxBg[2]) < 15, `Latar harus jadi B&W (R≈B), dapat ${[...pxBg]}`);
  assert.ok(pxSub[0] - pxSub[2] > 120, `Subjek merah harus tetap berwarna cerah, dapat ${[...pxSub]}`);

  /* Depth Text: teks kuning #facc15 melintang di y=0.5 dengan belakangSubjek=true */
  const outDepth = document.createElement('canvas');
  mesin.renderKeKanvas(fotoSubjek, {
    efek: { aiSubjekMask: maskKompakUji, aiSubjekMode: 'asli', aiSubjekFeather: 0 },
    teks: [logika.buatLapisanTeks({ isi: 'HARA', x: 0.5, y: 0.5, warna: '#facc15', belakangSubjek: true, bayangan: false })],
  }, outDepth, { paksa2D: true });
  const cD = outDepth.getContext('2d');
  const pxLatarTeks = cD.getImageData(6, 40, 1, 1).data;
  const pxDepanSub = cD.getImageData(40, 40, 1, 1).data;
  assert.ok(pxLatarTeks[0] > 200 && pxLatarTeks[1] > 170, `Teks kuning harus terlihat di area latar: ${[...pxLatarTeks]}`);
  assert.ok(pxDepanSub[0] > 190 && pxDepanSub[1] < 90, `Subjek merah harus menutupi teks di tengah: ${[...pxDepanSub]}`);
});

/* ── 6. UI Integrasi & i18n Batch 1 ── */
await uji('UI & i18n AI Batch 1: Panel Efek, Selektif, Teks terpasang + EN/JA seimbang persis', () => {
  const r = logika.resepAwal();
  r.efek.aiSubjekMask = maskKompakUji;
  r.efek.aiSubjekMode = 'bokeh';
  r.teks = [logika.buatLapisanTeks({ isi: 'Majalah', belakangSubjek: true })];

  const hEfek = panelF4.renderPanelEfek(r, { efekSub: 'cerdas' });
  assert.ok(hEfek.includes('data-ft-ai-subjek="deteksi"') && hEfek.includes('data-ft-ai-mode="bokeh"'));
  assert.ok(hEfek.includes('data-ft-aksi="pusat-ai"'));

  const hMsk = panelF3.renderPanelMasker(r, {});
  assert.ok(hMsk.includes('data-ft-msk-tambah="subjek"') && hMsk.includes('data-ft-msk-tambah="latar"'));

  const hTeks = panelPro.renderPanelTeks(r, {});
  assert.ok(hTeks.includes('data-ft-teks-toggle="belakangSubjek"'));

  const kunci = [
    'Pusat Model AI', 'Pusat Model AI Lokal', 'Subjek AI', 'Latar AI',
    'Belakang Subjek', 'Color Pop Subjek', 'Kekuatan Bokeh AI', 'Impor .onnx',
  ];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto AI Lokal Batch 1 (Pusat AI + F6.20 Segmentasi Subjek): ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
