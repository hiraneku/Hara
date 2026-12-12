/* Uji Studio Foto Fase 5 — Gelombang C (F5.8–F5.10):
   - F5.8: Pemandu Komposisi (6 mode) & Mode Pindai Dokumen Anti-Bayangan
   - F5.9: Photobooth Strip 4-Pose (Life4Cuts) & Freestyle Scrapbook Collage
   - F5.10: Match Color (Reinhard Lab), Chroma Key (Hapus/Ganti Latar),
            Pembuat Pas Foto (3x4/4x6 + Lembar Cetak 4R), Pemecah Carousel (2–4 Slide),
            & Ekspor Kompresi Target Ukuran (KB)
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
globalThis.requestAnimationFrame = fn => setTimeout(fn, 0);
globalThis.cancelAnimationFrame = id => clearTimeout(id);

function buatKonteksMock(canvas) {
  let w = canvas.width || 64;
  let h = canvas.height || 64;
  let buf = new Uint8ClampedArray(w * h * 4);
  const log = { rotate: 0, fillText: [], rect: 0 };

  const sinkron = () => {
    const nw = Math.max(1, canvas.width || 1);
    const nh = Math.max(1, canvas.height || 1);
    if (nw !== w || nh !== h) {
      w = nw; h = nh;
      buf = new Uint8ClampedArray(w * h * 4);
    }
  };

  const ctx = {
    canvas,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    __log: log,
    save() {},
    restore() {},
    translate() {},
    rotate(a) { if (Math.abs(a) > 0.001) log.rotate++; },
    scale() {},
    clip() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    rect() { log.rect++; },
    quadraticCurveTo() {},
    clearRect() { sinkron(); buf.fill(0); },
    fillRect() { sinkron(); log.rect++; },
    strokeRect() {},
    fill() {},
    stroke() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(s) { return { width: String(s || '').length * 8 }; },
    fillText(t) { log.fillText.push(String(t)); },
    strokeText() {},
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
    putImageData(img) {
      sinkron();
      buf.set(img.data.subarray(0, buf.length));
    },
  };
  canvas.__mockCtx = ctx;
  return ctx;
}

HTMLCanvasElement.prototype.getContext = function (type) {
  if (type !== '2d') return null;
  if (!this.__mockCtx) buatKonteksMock(this);
  return this.__mockCtx;
};
/* Mock toBlob yang meniru ukuran berkas proporsional terhadap dimensi × kualitas JPEG */
HTMLCanvasElement.prototype.toBlob = function (cb, fmt = 'image/jpeg', q = 0.92) {
  const bytes = Math.max(4096, Math.round(this.width * this.height * 0.45 * (q || 0.92)));
  cb(new Blob([new Uint8Array(bytes)], { type: fmt }));
};

const verMatch = fs.readFileSync('docs/foto/logika.js', 'utf8').match(/\?v=(\d+)/)
  || fs.readFileSync('docs/foto/alat-cerdas.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const cerdas = await import(`../../docs/foto/alat-cerdas.js${vq}`);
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

/* ── F5.8: Pemandu Komposisi & Mode Pindai Dokumen Anti-Bayangan ── */
await uji('F5.8: 6 Pemandu Komposisi lengkap & Pindai Dokumen memutihkan bayangan sambil mempertahankan teks gelap', () => {
  assert.deepEqual(
    logika.PANDUAN_KOMPOSISI.map(p => p.id),
    ['3x3', '4x4', 'golden', 'spiral', 'diagonal', 'safe'],
  );
  /* Kertas terkena bayangan (abu-abu 125) dengan garis teks tipis hitam (20) di tengah */
  const src = buatKanvas(60, 40, (x, y) => ((y === 20 && x >= 15 && x <= 45) ? [20, 20, 20] : [125, 125, 125]));
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(src, { efek: { scanDokumen: 'hitam-putih' } }, out, { paksa2D: true });
  const ctx = out.getContext('2d');
  const kertas = ctx.getImageData(5, 5, 1, 1).data;
  const tinta = ctx.getImageData(30, 20, 1, 1).data;
  assert.ok(kertas[0] > 235, `Kertas berbayangan harus diputihkan, dapat ${kertas[0]}`);
  assert.ok(tinta[0] < 95, `Tinta teks harus tetap hitam tegas, dapat ${tinta[0]}`);
});

/* ── F5.9: Photobooth 4-Pose (Life4Cuts) & Freestyle Scrapbook ── */
await uji('F5.9: Photobooth Strip 4-Pose (600×1800) & Freestyle Scrapbook (rotasi polaroid + acak seed)', () => {
  const imgs = [
    buatKanvas(40, 30, () => [220, 90, 90]),
    buatKanvas(40, 30, () => [90, 180, 120]),
    buatKanvas(40, 30, () => [90, 130, 220]),
    buatKanvas(40, 30, () => [230, 190, 80]),
  ];
  const outPb = document.createElement('canvas');
  mesin.renderPhotoboothKeKanvas(imgs, outPb, { lebar: 600, tinggi: 1800, judul: 'HARA 4CUTS', sub: '2026.12.12' });
  assert.equal(outPb.width, 600);
  assert.equal(outPb.height, 1800);
  assert.ok(outPb.getContext('2d').__log.fillText.includes('2026.12.12'));

  const outSc = document.createElement('canvas');
  mesin.renderScrapbookKeKanvas(imgs, outSc, { lebar: 400, tinggi: 400, seed: 2 });
  assert.equal(outSc.width, 400);
  assert.ok(outSc.getContext('2d').__log.rotate >= 4, 'Scrapbook harus merotasi tiap kartu foto');
  const s1 = logika.daftarSlotScrapbook(4, 1);
  const s2 = logika.daftarSlotScrapbook(4, 3);
  assert.notEqual(s1[0].x, s2[0].x, 'Seed acak harus mengubah tata letak scrapbook');
});

/* ── F5.10a: Match Color (Reinhard Color Transfer di ruang CIE Lab) ── */
await uji('F5.10: Match Color (Reinhard CIE Lab) roundtrip presisi & mentransfer mood warna hangat ke foto dingin', () => {
  const [L, a, b] = cerdas.rgbKeLab(210, 120, 65);
  const [r2, g2, b2] = cerdas.labKeRgb(L, a, b);
  assert.ok(Math.abs(r2 - 210) <= 2 && Math.abs(g2 - 120) <= 2 && Math.abs(b2 - 65) <= 2);

  /* Foto referensi hangat keemasan */
  const ref = buatKanvas(24, 24, x => (x < 12 ? [245, 175, 85] : [215, 130, 60]));
  const statRef = cerdas.hitungStatistikLab(ref.getContext('2d').getImageData(0, 0, 24, 24).data);
  assert.ok(statRef && statRef.mB > 25, 'Referensi hangat harus memiliki mean b* positif kuat');

  /* Foto target biru dingin */
  const target = buatKanvas(24, 24, x => (x < 12 ? [60, 110, 210] : [90, 140, 225]));
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(target, { efek: { matchStat: statRef, matchKuat: 95 } }, out, { paksa2D: true });
  const px = out.getContext('2d').getImageData(6, 12, 1, 1).data;
  assert.ok(px[0] > 170 && px[0] > px[2] + 50, `Foto dingin harus bergeser hangat keemasan: RGB=(${px[0]},${px[1]},${px[2]})`);
});

/* ── F5.10b: Chroma Key / Hapus & Ganti Latar Seragam ── */
await uji('F5.10: Chroma Key mendeteksi latar hijau tepi, menghapus jadi transparan, atau mengganti ke Merah resmi', () => {
  /* Latar hijau screen (#20c834), subjek merah di tengah */
  const src = buatKanvas(30, 30, (x, y) => (x >= 10 && x <= 20 && y >= 10 && y <= 20 ? [220, 45, 50] : [32, 200, 52]));
  const rgba = src.getContext('2d').getImageData(0, 0, 30, 30).data;
  const tepiHex = cerdas.deteksiWarnaTepiHex(rgba, 30, 30);
  assert.equal(tepiHex, '#20c834');

  const outTrans = document.createElement('canvas');
  mesin.renderKeKanvas(src, { efek: { chromaAktif: true, chromaTarget: tepiHex, chromaToleransi: 35, chromaGanti: 'transparan' } }, outTrans, { paksa2D: true });
  const dT = outTrans.getContext('2d');
  assert.equal(dT.getImageData(2, 2, 1, 1).data[3], 0, 'Latar hijau harus menjadi transparan (alpha=0)');
  assert.equal(dT.getImageData(15, 15, 1, 1).data[3], 255, 'Subjek merah di tengah harus tetap solid');

  const outMerah = document.createElement('canvas');
  mesin.renderKeKanvas(src, { efek: { chromaAktif: true, chromaTarget: tepiHex, chromaToleransi: 35, chromaGanti: '#dc2626' } }, outMerah, { paksa2D: true });
  const bgMerah = outMerah.getContext('2d').getImageData(2, 2, 1, 1).data;
  assert.ok(bgMerah[0] > 200 && bgMerah[1] < 50, `Latar harus terganti Merah: RGB=(${bgMerah[0]},${bgMerah[1]},${bgMerah[2]})`);
});

/* ── F5.10c: Pembuat Pas Foto + Lembar Cetak 4R & Pemecah Carousel ── */
await uji('F5.10: Pas Foto 3×4 cm (354×472), Lembar 4R (1200×1800), & Pemecah Carousel 3–4 slide seamless', () => {
  const wajah = buatKanvas(60, 80, (x, y) => (x > 15 && x < 45 && y > 15 && y < 65 ? [215, 175, 145] : [240, 240, 240]));
  const pas = document.createElement('canvas');
  cerdas.renderPasFotoKeKanvas(wajah, pas, { ukuranId: '3x4', gantiLatar: '#1d4ed8', toleransi: 30 });
  assert.equal(pas.width, 354);
  assert.equal(pas.height, 472);
  const sudutBiru = pas.getContext('2d').getImageData(4, 4, 1, 1).data;
  assert.ok(sudutBiru[2] > 180 && sudutBiru[0] < 60, `Latar pas foto harus Biru resmi: RGB=(${sudutBiru[0]},${sudutBiru[1]},${sudutBiru[2]})`);

  const lembar = cerdas.renderLembarCetak4R(pas, '3x4');
  assert.equal(lembar.width, 1200);
  assert.equal(lembar.height, 1800);

  const pano = buatKanvas(300, 100, x => (x < 100 ? [220, 40, 40] : (x < 200 ? [40, 190, 80] : [40, 90, 220])));
  const slides3 = cerdas.pecahKanvasCarousel(pano, 3, '1:1', 1080);
  assert.equal(slides3.length, 3);
  assert.equal(slides3[0].width, 1080);
  assert.equal(slides3[0].height, 1080);

  const slides4 = cerdas.pecahKanvasCarousel(pano, 4, '4:5', 1080);
  assert.equal(slides4.length, 4);
  assert.equal(slides4[0].height, 1350);
});

/* ── F5.10d: Ekspor Kompresi Target Ukuran (KB) ── */
await uji('F5.10: eksporGambar dengan targetKb=100 mengompresi berkas hingga <= 100 KB otomatis', async () => {
  const besar = buatKanvas(1200, 900, () => [120, 140, 160]);
  const res = await mesin.eksporGambar(besar, logika.resepAwal(), { format: 'image/jpeg', kualitas: 0.95, targetKb: 100 });
  assert.ok(res.blob.size <= 100 * 1024, `Ukuran berkas (${res.blob.size} B) harus <= 102400 B`);
});

/* ── F5.8b: Perspektif Keystone 4-Sudut (Homography 3×3 + Bilinear Warp) ── */
await uji('F5.8: Perspektif Keystone 4-Sudut meluruskan trapesium kertas miring jadi persegi penuh & ikut reset crop', () => {
  /* Latar gelap (10,10,10), kertas putih (250,250,250) berbentuk trapesium di dalam (tl/tr/br/bl) */
  const src = buatKanvas(100, 100, (x, y) => {
    const ny = y / 99;
    if (ny < 0.2 || ny > 0.85) return [10, 10, 10];
    const t = (ny - 0.2) / 0.65;
    const xKiri = (0.25 + (0.10 - 0.25) * t) * 99;
    const xKanan = (0.75 + (0.90 - 0.75) * t) * 99;
    return (x >= xKiri && x <= xKanan) ? [250, 250, 250] : [10, 10, 10];
  });
  const ks = { aktif: true, tl: [0.27, 0.22], tr: [0.73, 0.22], br: [0.88, 0.83], bl: [0.12, 0.83] };
  const r = logika.normalisasiResep({ keystone: ks });
  assert.equal(logika.adaKeystoneAktif(r.keystone), true);
  assert.equal(logika.tabAktifBerisiEdit(r).crop, true);

  const out = document.createElement('canvas');
  mesin.renderKeKanvas(src, r, out, { paksa2D: true });
  const ctx = out.getContext('2d');
  /* Sudut-sudut output sekarang seharusnya putih kertas (> 230), bukan hitam latar */
  const pTL = ctx.getImageData(2, 2, 1, 1).data[0];
  const pTR = ctx.getImageData(out.width - 3, 2, 1, 1).data[0];
  const pBR = ctx.getImageData(out.width - 3, out.height - 3, 1, 1).data[0];
  const pBL = ctx.getImageData(2, out.height - 3, 1, 1).data[0];
  assert.ok(pTL > 230 && pTR > 230 && pBR > 230 && pBL > 230,
    `Ke-4 sudut hasil warp harus putih kertas: TL=${pTL}, TR=${pTR}, BR=${pBR}, BL=${pBL}`);

  const rReset = logika.resetBagianResep(r, 'crop');
  assert.equal(logika.adaKeystoneAktif(rReset.keystone), false);
});

/* ── F5.8c & F5.10: Audit Reset Snapshot A & Aksi Cepat Kirim ke Catatan ── */
await uji('F5.8 & F5.10: lepasSumberSesi reset Snapshot A/Keystone + tombol 4-Sudut & Kirim ke Catatan terpasang', () => {
  const srcLayar = fs.readFileSync('docs/foto/layar.js', 'utf8');
  assert.ok(srcLayar.includes('uiPro.snapshotA = null;'), 'lepasSumberSesi harus mereset uiPro.snapshotA');
  assert.ok(srcLayar.includes('uiPro.lihatSnapA = false;'), 'lepasSumberSesi harus mereset uiPro.lihatSnapA');
  assert.ok(srcLayar.includes('uiPro.modeKeystone = false;'), 'lepasSumberSesi harus mereset uiPro.modeKeystone');
  assert.ok(srcLayar.includes('data-ft-crop-aksi="keystone"'), 'Tombol 4-Sudut harus hadir di panel Potong');
  assert.ok(srcLayar.includes('data-ft-aksi="kirim-catatan"'), 'Tombol Kirim ke Catatan harus hadir di Editor');
  assert.ok(srcLayar.includes('id="ft-ks-overlay"'), 'Overlay 4-Sudut Keystone harus hadir di viewport');
});

/* ── UI & i18n Fase 5C ── */
await uji('UI & i18n Fase 5C: Panel Pindai & Latar lengkap + seluruh kamus EN/JA seimbang', () => {
  const html = panelF4.renderPanelEfek(logika.normalisasiResep({ efek: { scanDokumen: 'bersih', chromaAktif: true } }), { efekSub: 'cerdas' });
  assert.ok(html.includes('data-ft-efek-scan="bersih"') && html.includes('data-ft-efek-chroma="auto"'));
  assert.ok(html.includes('data-ft-efek-chroma-ganti="#dc2626"') && html.includes('data-ft-efek-sl="chromaToleransi"'));

  const kunci = [
    'Golden Ratio', 'Spiral', 'Safe Zone', 'Kertas Bersih', 'Papan Tulis', 'Pindai & Latar',
    'Hapus / Ganti Latar', 'Match Color', 'Simpan Snapshot A', 'Banding A / B',
    'Photobooth 4-Pose', 'Scrapbook', 'Pembuat Pas Foto', 'Unduh Lembar 4R',
    'Pemecah Carousel', 'Target ukuran berkas (kompresi otomatis)',
    '4-Sudut', 'Terapkan 4-Sudut', 'Kirim ke Catatan',
  ];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto Fase 5C: ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
