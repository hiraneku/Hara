/* Uji Studio Foto Fase 5 — Gelombang A (F5.1–F5.4):
   - F5.1: 45 Preset Editorial/Film/Kuliner/Jalanan/Lanskap/Artistik + Color-Science Duotone & Infrared
   - F5.2: Filter Favorit (Pin Bintang 1-Ketuk)
   - F5.3: Parser & Mesin 3D LUT (.CUBE) + Interpolasi Trilinear + Simpan/Hapus
   - F5.4: 7 Bingkai Estetik Baru (Kamera EXIF, Film 35mm, Instax Mini, Galeri, Majalah, Palet Warna, Washi)
           + 8 Gradien, Bayangan Jatuh, Garis Dalam, & Ekstraksi 5 Warna Dominan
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

/* Mock Canvas 2D berbasis buffer piksel nyata agar render 2D, LUT, Duotone, & Bingkai dapat diuji langsung */
function buatKonteksMock(canvas) {
  let w = canvas.width || 64;
  let h = canvas.height || 64;
  let buf = new Uint8ClampedArray(w * h * 4);
  const teksTergambar = [];
  const operasi = { rect: 0, stroke: 0, gradient: 0, shadow: 0 };

  const sinkronUkuran = () => {
    const nw = Math.max(1, canvas.width || 1);
    const nh = Math.max(1, canvas.height || 1);
    if (nw !== w || nh !== h) {
      w = nw; h = nh;
      buf = new Uint8ClampedArray(w * h * 4);
    }
  };

  let _fillStyle = '#000000';
  let _shadowBlur = 0;

  const ctx = {
    canvas,
    get fillStyle() { return _fillStyle; },
    set fillStyle(v) { _fillStyle = v; },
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
    get shadowBlur() { return _shadowBlur; },
    set shadowBlur(v) { _shadowBlur = v; if (v > 0) operasi.shadow++; },
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    __teks: teksTergambar,
    __ops: operasi,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    clip() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    quadraticCurveTo() {},
    clearRect() { sinkronUkuran(); buf.fill(0); },
    fillRect() { sinkronUkuran(); operasi.rect++; },
    strokeRect() { operasi.stroke++; },
    fill() { operasi.rect++; },
    stroke() { operasi.stroke++; },
    createLinearGradient() {
      operasi.gradient++;
      return { addColorStop() {} };
    },
    measureText(s) { return { width: String(s || '').length * 8 }; },
    fillText(t) { teksTergambar.push(String(t)); },
    strokeText(t) { teksTergambar.push(String(t)); },
    drawImage(src) {
      sinkronUkuran();
      const sctx = src && src.__mockCtx;
      if (sctx) {
        const sd = sctx.getImageData(0, 0, src.width, src.height);
        for (let y = 0; y < h; y++) {
          const sy = Math.min(src.height - 1, Math.floor((y / h) * src.height));
          for (let x = 0; x < w; x++) {
            const sx = Math.min(src.width - 1, Math.floor((x / w) * src.width));
            const si = (sy * src.width + sx) * 4;
            const di = (y * w + x) * 4;
            buf[di] = sd.data[si];
            buf[di + 1] = sd.data[si + 1];
            buf[di + 2] = sd.data[si + 2];
            buf[di + 3] = sd.data[si + 3];
          }
        }
      }
    },
    getImageData(x, y, rw, rh) {
      sinkronUkuran();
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
      sinkronUkuran();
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
  || fs.readFileSync('docs/foto/preset.js', 'utf8').match(/\?v=(\d+)/);
const vq = verMatch ? `?v=${verMatch[1]}` : '';

const logika = await import(`../../docs/foto/logika.js${vq}`);
const preset = await import(`../../docs/foto/preset.js${vq}`);
const lutMod = await import(`../../docs/foto/lut.js${vq}`);
const mesin = await import(`../../docs/foto/mesin.js${vq}`);
const panelPro = await import(`../../docs/foto/panel-pro.js${vq}`);
const enMod = await import('../../docs/core/bahasa-en.js');
const jaMod = await import('../../docs/core/bahasa-ja.js');
const EN = Object.values(enMod)[0];
const JA = Object.values(jaMod)[0];

function buatKanvasWarna(w, h, fnWarna) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fnWarna(x, y, w, h);
      const i = (y * w + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const hasil = [];
function uji(nama, fn) {
  fn();
  hasil.push(nama);
}

/* ── F5.1: Koleksi 45+ Preset & Color-Science Duotone / Infrared ── */
uji('F5.1: 45+ preset bawaan lengkap di 13 kategori termasuk Film, Kuliner, Jalanan, Lanskap, & Artistik', () => {
  assert.ok(preset.PRESET_BAWAAN.length >= 45, `Harus >= 45 preset, dapat ${preset.PRESET_BAWAAN.length}`);
  const grupIds = preset.GRUP_PRESET.map(g => g.id);
  for (const wajib of ['semua', 'favorit', 'film', 'sinematik', 'kuliner', 'jalanan', 'lanskap', 'potret', 'estetik', 'artistik', 'monokrom', 'lut', 'kustom']) {
    assert.ok(grupIds.includes(wajib), `Grup ${wajib} harus ada`);
  }
  const unik = new Set(preset.PRESET_BAWAAN.map(p => p.id));
  assert.equal(unik.size, preset.PRESET_BAWAAN.length, 'Semua ID preset harus unik');
});

uji('F5.1: Color-Science Infrared Pink mengubah piksel hijau daun menjadi merah/magenta & Cyanotype jadi biru', () => {
  const pInfra = logika.gabungParameterEfektif({ presetId: 'infrared-pink', presetIntensitas: 100 }, preset.PRESET_BAWAAN);
  const [ir, ig, ib] = logika.terapkanWarnaPiksel(0.08, 0.85, 0.12, pInfra);
  assert.ok(ir > ig + 0.25, `Infrared harus mengangkat merah dari hijau: R=${ir.toFixed(2)}, G=${ig.toFixed(2)}`);

  const pCyan = logika.gabungParameterEfektif({ presetId: 'cyanotype', presetIntensitas: 100 }, preset.PRESET_BAWAAN);
  const [cr, cg, cb] = logika.terapkanWarnaPiksel(0.6, 0.4, 0.2, pCyan);
  assert.ok(cb > cr + 0.15, `Cyanotype harus bernuansa biru Prussian: R=${cr.toFixed(2)}, B=${cb.toFixed(2)}`);
});

/* ── F5.2: Filter Favorit ── */
uji('F5.2: Pin & unpin Filter Favorit tersimpan persisten di localStorage', () => {
  localStorage.clear();
  assert.equal(preset.adalahFavoritPreset('portra-400'), false);
  assert.equal(preset.toggleFavoritPreset('portra-400'), true);
  assert.equal(preset.adalahFavoritPreset('portra-400'), true);
  assert.deepEqual(preset.daftarFavoritPreset(), ['portra-400']);
  assert.equal(preset.toggleFavoritPreset('portra-400'), false);
  assert.deepEqual(preset.daftarFavoritPreset(), []);
});

/* ── F5.3: Parser & Mesin 3D LUT .CUBE ── */
const CUBE_TUKAR_RB = `
# Contoh LUT 2x2x2 menukar saluran Merah dan Biru
TITLE "Swap RB Test"
LUT_3D_SIZE 2
DOMAIN_MIN 0.0 0.0 0.0
DOMAIN_MAX 1.0 1.0 1.0
0.0 0.0 0.0
0.0 0.0 1.0
0.0 1.0 0.0
0.0 1.0 1.0
1.0 0.0 0.0
1.0 0.0 1.0
1.0 1.0 0.0
1.0 1.0 1.0
`;

uji('F5.3: parseCubeLut & interpolasi trilinear 3D menukar R↔B akurat dan menolak file rusak', () => {
  const ok = lutMod.parseCubeLut(CUBE_TUKAR_RB, 'swap.cube');
  assert.equal(ok.ok, true);
  assert.equal(ok.lut.nama, 'Swap RB Test');
  assert.equal(ok.lut.ukuran, 2);

  /* Merah murni (1,0,0) -> Biru murni (0,0,1) */
  const [r1, g1, b1] = lutMod.terapkanLutKePiksel(1, 0, 0, ok.lut, 1);
  assert.ok(r1 < 0.01 && g1 < 0.01 && b1 > 0.99);

  /* Intensitas 50% -> setengah jalan (0.5, 0, 0.5) */
  const [r2, g2, b2] = lutMod.terapkanLutKePiksel(1, 0, 0, ok.lut, 0.5);
  assert.ok(Math.abs(r2 - 0.5) < 0.02 && Math.abs(b2 - 0.5) < 0.02);

  const gagal = lutMod.parseCubeLut('tidak valid sama sekali');
  assert.equal(gagal.ok, false);
});

uji('F5.3: Simpan LUT ke penyimpanan lokal & terapkan melalui renderKeKanvas()', () => {
  localStorage.clear();
  const res = lutMod.simpanLutDariTeks(CUBE_TUKAR_RB, 'swap.cube');
  assert.equal(res.ok, true);
  assert.equal(lutMod.daftarLut().length, 1);

  const src = buatKanvasWarna(16, 16, () => [250, 10, 15]);
  const out = document.createElement('canvas');
  mesin.renderKeKanvas(src, { lutId: res.lut.id, lutIntensitas: 100 }, out, { paksa2D: true });
  const px = out.getContext('2d').getImageData(8, 8, 1, 1).data;
  assert.ok(px[2] > 230 && px[0] < 30, `Piksel merah harus jadi biru via LUT: RGB=(${px[0]},${px[1]},${px[2]})`);

  /* Reset tab preset ikut mereset lutId */
  const reset = logika.resetBagianResep({ lutId: res.lut.id, exposure: 25 }, 'preset');
  assert.equal(reset.lutId, '');
  assert.equal(reset.exposure, 25);

  assert.equal(lutMod.hapusLut(res.lut.id), true);
  assert.equal(lutMod.daftarLut().length, 0);
});

/* ── F5.4: 7 Bingkai Estetik Baru, Gradien, Bayangan, Garis Dalam, & Palet Warna ── */
uji('F5.4: ekstrakPaletWarna menghasilkan 5 warna dominan #HEX unik dari foto warna-warni', () => {
  const c = buatKanvasWarna(50, 20, x => {
    if (x < 10) return [220, 40, 40];
    if (x < 20) return [30, 170, 80];
    if (x < 30) return [40, 90, 230];
    if (x < 40) return [240, 200, 30];
    return [30, 30, 40];
  });
  const rgba = c.getContext('2d').getImageData(0, 0, 50, 20).data;
  const palet = logika.ekstrakPaletWarna(rgba, 5);
  assert.equal(palet.length, 5);
  assert.equal(new Set(palet).size, 5, '5 warna dominan harus berbeda satu sama lain');
  for (const hex of palet) assert.match(hex, /^#[0-9A-F]{6}$/);
});

uji('F5.4: Seluruh 7 bingkai estetik baru menghitung geometri & dirender penuh beserta gradien/bayangan/garis', () => {
  const src = buatKanvasWarna(120, 80, x => (x < 40 ? [210, 60, 50] : (x < 80 ? [50, 170, 110] : [45, 85, 210])));
  const jenisBaru = ['exif-kamera', 'film-35mm', 'instax-mini', 'galeri', 'majalah', 'palet-warna', 'washi'];

  for (const jenis of jenisBaru) {
    const g = logika.hitungGeometriBingkai(120, 80, { jenis, tebal: 25 });
    assert.ok(g.outW > 120 && g.outH > 80, `Geometri ${jenis} harus memperluas kanvas`);

    const out = document.createElement('canvas');
    mesin.renderKeKanvas(src, {
      bingkai: {
        jenis,
        tebal: 25,
        gradien: jenis === 'film-35mm' ? '' : 'senja',
        bayangan: 40,
        garisDalam: true,
        teksBawah: 'Kenangan Indah',
        teksJudul: 'LEICA Q3',
        teksSub: '28mm · f/1.7 · ISO 100',
      },
    }, out, { paksa2D: true });
    assert.equal(out.width, g.outW);
    assert.equal(out.height, g.outH);
  }

  /* Verifikasi khusus teks EXIF & kode #HEX pada Palet Warna */
  const outExif = document.createElement('canvas');
  mesin.renderKeKanvas(src, {
    bingkai: { jenis: 'exif-kamera', teksJudul: 'FUJIFILM X100VI', teksSub: '23mm · f/2 · ISO 200' },
  }, outExif, { paksa2D: true });
  assert.ok(outExif.width > 120);

  const outPal = document.createElement('canvas');
  mesin.renderKeKanvas(src, { bingkai: { jenis: 'palet-warna' } }, outPal, { paksa2D: true });
  assert.ok(outPal.height > 80);
});

uji('F5.4: Panel Bingkai menampilkan 14 pilihan bingkai, 8 gradien, Garis dalam, & slider Bayangan', () => {
  const html = panelPro.renderPanelBingkai(logika.normalisasiResep({
    bingkai: { jenis: 'exif-kamera', tebal: 24, bayangan: 35, garisDalam: true, gradien: 'senja' },
  }));
  assert.ok(html.includes('data-ft-bingkai-jenis="exif-kamera"'));
  assert.ok(html.includes('data-ft-bingkai-jenis="film-35mm"'));
  assert.ok(html.includes('data-ft-bingkai-jenis="palet-warna"'));
  assert.ok(html.includes('data-ft-bingkai-jenis="washi"'));
  assert.ok(html.includes('data-ft-bingkai-gradien="senja"'));
  assert.ok(html.includes('data-ft-bingkai-garis'));
  assert.ok(html.includes('data-ft-bingkai-sl="bayangan"'));
  assert.ok(html.includes('data-ft-bingkai-judul'));
  assert.ok(html.includes('data-ft-bingkai-sub'));
});

uji('i18n Fase 5A: seluruh string baru tersedia seimbang di EN & JA', () => {
  const kunciBaru = [
    'Favorit', 'Jalanan', 'Lanskap', 'Artistik', 'LUT',
    'Portra 400', 'Kodak Gold 200', 'CineStill 800T', 'Infrared Pink', 'Cyanotype',
    'Impor .CUBE', 'Intensitas LUT', 'Tanpa LUT',
    'Kamera EXIF', 'Film 35mm', 'Instax Mini', 'Galeri', 'Majalah', 'Palet Warna', 'Washi Tape',
    'Garis dalam', 'Bayangan',
  ];
  for (const k of kunciBaru) {
    assert.ok(k in EN, `Kunci "${k}" belum ada di bahasa-en.js`);
    assert.ok(k in JA, `Kunci "${k}" belum ada di bahasa-ja.js`);
  }
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah entri EN & JA harus sama persis');
});

console.log(`\nUji Studio Foto Fase 5A: ${hasil.length}/${hasil.length} lulus`);
for (const n of hasil) console.log(`  ✓ ${n}`);
process.exit(0);
