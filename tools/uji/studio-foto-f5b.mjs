/* Uji Studio Foto Fase 5 — Gelombang B (F5.5–F5.7):
   - F5.5: CineBloom Glow, Debu & Goresan Film, Rainbow Flare, Chromatic/RGB Split,
           Mirror/Kaleidoskop, 1-Ketuk Color Pop, & Gaya Artistik (Pixel Art, Halftone, Sketsa, Lukisan)
   - F5.6: 30 Stiker Vektor SVG Offline & Integrasi Hamoji Hara (Bawaan + Kustom)
   - F5.7: 10 Templat Teks 1-Ketuk, Teks Gradien, Glassmorphism, Neon Glow, & Teks Melengkung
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

const logGlobal = { rotate: 0, fillText: [], linearGrad: 0, radialGrad: 0, arc: 0 };

function buatKonteksMock(canvas) {
  let w = canvas.width || 64;
  let h = canvas.height || 64;
  let buf = new Uint8ClampedArray(w * h * 4);
  const log = { rotate: 0, fillText: [], linearGrad: 0, radialGrad: 0, arc: 0 };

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
    rotate(a) { if (Math.abs(a) > 0.001) { log.rotate++; logGlobal.rotate++; } },
    scale() {},
    clip() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() { log.arc++; logGlobal.arc++; },
    quadraticCurveTo() {},
    clearRect() { sinkron(); buf.fill(0); },
    fillRect() { sinkron(); },
    strokeRect() {},
    fill() {},
    stroke() {},
    createLinearGradient() { log.linearGrad++; logGlobal.linearGrad++; return { addColorStop() {} }; },
    createRadialGradient() { log.radialGrad++; logGlobal.radialGrad++; return { addColorStop() {} }; },
    measureText(s) { return { width: String(s || '').length * 9 }; },
    fillText(t) { log.fillText.push(String(t)); logGlobal.fillText.push(String(t)); },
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
HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,AA==';

const verMatch = fs.readFileSync('docs/foto/logika.js', 'utf8').match(/\?v=(\d+)/)
  || fs.readFileSync('docs/foto/stiker.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const stiker = await import(`../../docs/foto/stiker.js${vq}`);
const panelPro = await import(`../../docs/foto/panel-pro.js${vq}`);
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
function uji(nama, fn) { fn(); hasil.push(nama); }

/* ── F5.5: Efek Visual Kreatif & Artistik ── */
uji('F5.5: 1-Ketuk Color Pop mempertahankan warna Merah dan mengubah area Biru menjadi B&W', () => {
  const src = buatKanvas(40, 20, x => (x < 20 ? [235, 30, 30] : [30, 85, 235]));
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(src, { efek: { colorPopAktif: true, colorPopHue: 0, colorPopRentang: 34 } }, out, { paksa2D: true });
  const ctx = out.getContext('2d');
  const merah = ctx.getImageData(8, 10, 1, 1).data;
  const biru = ctx.getImageData(30, 10, 1, 1).data;
  assert.ok(merah[0] - merah[2] > 160, `Sisi merah harus tetap menyala: RGB=(${merah[0]},${merah[1]},${merah[2]})`);
  assert.ok(Math.abs(biru[0] - biru[2]) <= 4, `Sisi biru harus jadi B&W netral: RGB=(${biru[0]},${biru[1]},${biru[2]})`);
});

uji('F5.5: Mirror Kiri mencerminkan sisi kiri ke sisi kanan & RGB Split memisahkan kanal R dan B', () => {
  const srcMirror = buatKanvas(40, 20, x => (x < 20 ? [240, 50, 40] : [20, 20, 25]));
  const outM = document.createElement('canvas');
  mesin.renderKeKanvas(srcMirror, { efek: { cermin: 'kiri' } }, outM, { paksa2D: true });
  const kanan = outM.getContext('2d').getImageData(34, 10, 1, 1).data;
  assert.ok(kanan[0] > 210 && kanan[2] < 70, `Sisi kanan harus mencerminkan merah kiri: RGB=(${kanan[0]},${kanan[1]},${kanan[2]})`);

  /* Garis putih vertikal sempit di tengah -> RGB Split memisahkan merah ke kanan & biru ke kiri */
  const srcSplit = buatKanvas(60, 20, x => (x >= 28 && x <= 31 ? [255, 255, 255] : [0, 0, 0]));
  const outS = document.createElement('canvas');
  mesin.renderKeKanvas(srcSplit, { efek: { rgbSplit: 90 } }, outS, { paksa2D: true });
  const d = outS.getContext('2d').getImageData(0, 10, 60, 1).data;
  let adaFringe = false;
  for (let x = 0; x < 60; x++) {
    if (Math.abs(d[x * 4] - d[x * 4 + 2]) > 200) { adaFringe = true; break; }
  }
  assert.ok(adaFringe, 'RGB Split harus menghasilkan pemisahan warna R vs B pada tepi objek');
});

uji('F5.5: CineBloom, Rainbow Flare, Debu Film, & 4 Gaya Artistik (Pixel/Halftone/Sketsa/Lukisan) berjalan bersih', () => {
  const src = buatKanvas(48, 36, (x, y) => (x < 24 && y < 18 ? [250, 240, 210] : [40, 90, 140]));
  for (const gaya of ['pixel', 'halftone', 'sketsa', 'lukisan']) {
    const out = document.createElement('canvas');
    mesin.renderKeKanvas(src, {
      efek: { bloomKuat: 65, debuKuat: 50, flareJenis: 'pelangi', flareKuat: 60, gayaJenis: gaya, gayaKuat: 60 },
    }, out, { paksa2D: true });
    assert.equal(out.width, 48);
    assert.equal(out.height, 36);
  }
  /* Deteksi aktif & reset tab Efek */
  const resepEfek = logika.normalisasiResep({ efek: { bloomKuat: 40, cermin: 'kaleidoskop' } });
  assert.equal(logika.adaEfekAktif(resepEfek.efek), true);
  assert.equal(logika.tabAktifBerisiEdit(resepEfek).efek, true);
  const reset = logika.resetBagianResep(resepEfek, 'efek');
  assert.equal(logika.adaEfekAktif(reset.efek), false);
});

/* ── F5.6: Stiker Vektor SVG Offline & Integrasi Hamoji ── */
uji('F5.6: 30 stiker SVG offline & koleksi Hamoji (bawaan + kustom) dapat dikonversi jadi Data URL siap tempel', () => {
  assert.equal(stiker.STIKER_BAWAAN.length, 30);
  const unik = new Set(stiker.STIKER_BAWAAN.map(s => s.id));
  assert.equal(unik.size, 30);

  const stk = stiker.ambilStikerDenganId('kilau-emas');
  assert.ok(stk && stk.dataUrl.startsWith('data:image/svg+xml;charset=utf-8,'));

  /* Tambahkan Hamoji kustom di localStorage dan pastikan terbaca */
  localStorage.setItem('hara.hamoji.custom', JSON.stringify([
    { id: 'uji1', name: 'Kucing Lucu', dataUrl: 'data:image/png;base64,AA==' },
  ]));
  const daftarH = stiker.daftarStikerHamoji('#facc15');
  assert.ok(daftarH.length >= 21, `Harus mencakup kustom + >=20 Hamoji bawaan, dapat ${daftarH.length}`);
  assert.equal(daftarH[0].id, 'hk-uji1');
  const hamSvg = stiker.ambilStikerDenganId('hm-c1', '#facc15');
  assert.ok(hamSvg && hamSvg.dataUrl.includes(encodeURIComponent('#facc15')));
  localStorage.clear();
});

/* ── F5.7: 10 Templat Teks 1-Ketuk, Gradien, Glassmorphism, Neon Glow, & Teks Melengkung ── */
uji('F5.7: 10 Templat Teks 1-Ketuk, Gradien, Glassmorphism, Neon, & Teks Melengkung dirender akurat', () => {
  assert.equal(logika.TEMPLAT_TEKS.length, 10);
  const tLokasi = logika.buatTeksDariTemplat('lokasi');
  assert.equal(tLokasi.gayaLatar, 'glass');

  const tLengkung = logika.buatTeksDariTemplat('lengkung', 'HELLO');
  assert.equal(tLengkung.lengkung, 45);
  assert.equal(tLengkung.gradien, 'emas');

  /* terapkanTemplatKeTeks menjaga isi & posisi asli */
  const tUbah = logika.terapkanTemplatKeTeks({ ...tLokasi, isi: 'Balikpapan', x: 0.25, y: 0.75 }, 'neon');
  assert.equal(tUbah.isi, 'Balikpapan');
  assert.equal(tUbah.x, 0.25);
  assert.equal(tUbah.neon, true);
  assert.equal(tUbah.gradien, 'neon');

  /* Render kanvas: Teks Melengkung merotasi setiap huruf & membuat gradien linear */
  logGlobal.rotate = 0; logGlobal.linearGrad = 0; logGlobal.fillText.length = 0;
  const src = buatKanvas(120, 80, () => [30, 35, 45]);
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(src, { teks: [tLokasi, tLengkung, tUbah] }, out, { paksa2D: true });
  assert.ok(logGlobal.rotate >= 4, `Teks melengkung "HELLO" harus merotasi karakter di busur, dapat ${logGlobal.rotate}`);
  assert.ok(logGlobal.linearGrad >= 2, `Teks gradien & glassmorphism harus menggunakan createLinearGradient, dapat ${logGlobal.linearGrad}`);
  assert.ok(logGlobal.fillText.includes('H') && logGlobal.fillText.includes('O'), 'Huruf individual teks melengkung harus digambar');
});

/* ── UI Panel Fase 5B ── */
uji('UI Fase 5B: Panel Efek (5 sub-tab), Lapisan (+Laci Stiker & Hamoji), & Teks (+10 Templat/Gradien/Kaca/Lengkung)', () => {
  const r = logika.normalisasiResep({ teks: [logika.buatTeksDariTemplat('lokasi')] });

  const hEfekLeak = panelF4.renderPanelEfek(r, { efekSub: 'leak' });
  assert.ok(hEfekLeak.includes('data-ft-efek-sub="distorsi"') && hEfekLeak.includes('data-ft-efek-sub="artistik"'));
  assert.ok(hEfekLeak.includes('data-ft-efek-sl="bloomKuat"') && hEfekLeak.includes('data-ft-efek-sl="debuKuat"'));
  assert.ok(hEfekLeak.includes('data-ft-efek-flare="pelangi"'));

  const hEfekArt = panelF4.renderPanelEfek(r, { efekSub: 'artistik' });
  assert.ok(hEfekArt.includes('data-ft-efek-pop="toggle"') && hEfekArt.includes('data-ft-efek-gaya="sketsa"'));

  const hLay = panelF3.renderPanelLapisan(r, { stikerTerbuka: true, stikerGrup: 'hamoji', stikerWarna: '#ffffff' });
  assert.ok(hLay.includes('data-ft-lay-aksi="toggle-stiker"') && hLay.includes('data-ft-stiker-grup="hamoji"'));
  assert.ok(hLay.includes('data-ft-stiker-pilih="hm-c1"'));

  const hTeks = panelPro.renderPanelTeks(r, { teksId: r.teks[0].id });
  assert.ok(hTeks.includes('data-ft-teks-templat="majalah"') && hTeks.includes('data-ft-teks-templat="lengkung"'));
  assert.ok(hTeks.includes('data-ft-teks-gradien="senja"') && hTeks.includes('data-ft-teks-latar="glass"'));
  assert.ok(hTeks.includes('data-ft-teks-sl="lengkung"') && hTeks.includes('data-ft-teks-toggle="neon"'));
});

uji('i18n Fase 5B: seluruh string baru tersedia & seimbang persis antara EN & JA', () => {
  const kunci = [
    'Light Leak & Film', 'Distorsi', 'CineBloom Glow', 'Debu & Goresan', 'Sinar Surya',
    'Kaleidoskop', 'Chromatic / RGB Split', 'Color Pop', 'Pixel Art', 'Halftone', 'Sketsa Pensil', 'Lukisan Cat',
    'Stiker & Hamoji', 'Warna Hamoji', 'Templat teks 1-ketuk', 'Tag Lokasi', 'Neon Glow', 'Lengkung', 'Kaca',
  ];
  for (const k of kunci) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto Fase 5B: ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
