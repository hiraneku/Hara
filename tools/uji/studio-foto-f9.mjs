/* Pengujian Studio Foto Fase 9 — Optik Bioskop & Artistik (F9.1–F9.7):
   - F9.1: Water Reflection Ripple
   - F9.2: Tiny Planet 360° (Polar Stereografis)
   - F9.3: VHS Camcorder & Glitch Slice
   - F9.4: Manga Screentone & Speed Lines
   - F9.5: Anamorphic Streak Flare
   - F9.6: Orton Glow
   - F9.7: Thermal FLIR & Cyan Blueprint
   - Plus: normalisasiResep, adaEfekAktif, panel-fase4 UI & ROADMAP-STUDIO-FOTO.md */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

const {
  ANAMORF_WARNA, MANGA_MODE, VISI_MODE,
  terapkanPantulanAirData, terapkanTinyPlanetData, terapkanVhsDanGlitchData,
  terapkanMangaData, terapkanAnamorphicFlareData, terapkanOrtonGlowData,
  terapkanModeVisiData, adaOptikBioskopAktif,
} = await import('../../docs/foto/optik-bioskop.js');
const { resepAwal, normalisasiResep, adaEfekAktif } = await import('../../docs/foto/logika.js');
const { renderPanelEfek } = await import('../../docs/foto/panel-fase4.js');

let lolos = 0;
function uji(nama, fn) {
  fn();
  console.log('PASS', nama);
  lolos++;
}

function buatFoto(w = 64, h = 48) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      /* Langit jingga terang di atas, bangunan gelap + lampu terang di tengah */
      if (x >= 28 && x <= 34 && y >= 18 && y <= 24) {
        data[o] = 255; data[o + 1] = 252; data[o + 2] = 248; data[o + 3] = 255;
      } else if (y < h * 0.52) {
        data[o] = Math.round(180 - (y / h) * 80);
        data[o + 1] = Math.round(120 + (x / w) * 60);
        data[o + 2] = Math.round(90 + (y / h) * 120);
        data[o + 3] = 255;
      } else {
        data[o] = (x % 8 < 4) ? 35 : 58;
        data[o + 1] = 42;
        data[o + 2] = 52;
        data[o + 3] = 255;
      }
    }
  }
  return { w, h, data };
}

function hitungBeda(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) > 2 || Math.abs(a[i + 1] - b[i + 1]) > 2 || Math.abs(a[i + 2] - b[i + 2]) > 2) n++;
  }
  return n;
}

uji('F9.1 — Water Reflection Ripple hanya memantulkan area bawah garis horizon', () => {
  const { w, h, data } = buatFoto();
  const asal = new Uint8ClampedArray(data);
  terapkanPantulanAirData(data, w, h, { kuat: 90, horizon: 55 });
  const hy = Math.round(h * 0.55);
  /* Bagian atas (di atas horizon) tidak boleh berubah */
  for (let y = 0; y < hy; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      assert.equal(data[o], asal[o]);
      assert.equal(data[o + 1], asal[o + 1]);
      assert.equal(data[o + 2], asal[o + 2]);
    }
  }
  assert.ok(hitungBeda(asal, data) > w * 8, 'Area air harus berubah signifikan');
});

uji('F9.2 — Tiny Planet 360° mengubah geometri polar & sudut putar berpengaruh', () => {
  const { w, h, data: d0 } = buatFoto();
  const { data: d90 } = buatFoto();
  const { data: asal } = buatFoto();
  terapkanTinyPlanetData(d0, w, h, { kuat: 100, putar: 0 });
  terapkanTinyPlanetData(d90, w, h, { kuat: 100, putar: 90 });
  assert.ok(hitungBeda(asal, d0) > w * h * 0.45);
  assert.ok(hitungBeda(d0, d90) > w * h * 0.25, 'Rotasi planet harus mengubah piksel');
});

uji('F9.3 — VHS Camcorder & Glitch Slice memodifikasi piksel & deterministik', () => {
  const { w, h, data: v1 } = buatFoto();
  const { data: v2 } = buatFoto();
  const { data: asal } = buatFoto();
  terapkanVhsDanGlitchData(v1, w, h, { vhsKuat: 75, glitchKuat: 65 });
  terapkanVhsDanGlitchData(v2, w, h, { vhsKuat: 75, glitchKuat: 65 });
  assert.deepEqual(v1, v2, 'Harus deterministik untuk render stabil');
  assert.ok(hitungBeda(asal, v1) > w * h * 0.6);
});

uji('F9.4 — Manga Screentone & Speed Lines menghasilkan kontras tinta & garis aksi', () => {
  assert.equal(MANGA_MODE.length, 4);
  for (const m of ['screentone', 'speedlines', 'komik']) {
    const { w, h, data } = buatFoto();
    const asal = new Uint8ClampedArray(data);
    terapkanMangaData(data, w, h, { mode: m, kuat: 95 });
    assert.ok(hitungBeda(asal, data) > w * h * 0.2, `Mode ${m} harus mengubah foto`);
  }
});

uji('F9.5 — Anamorphic Streak Flare memancarkan suar horizontal biru dari highlight', () => {
  assert.equal(ANAMORF_WARNA.length, 4);
  const { w, h, data } = buatFoto();
  const asal = new Uint8ClampedArray(data);
  terapkanAnamorphicFlareData(data, w, h, { kuat: 90, warna: 'biru' });
  /* Piksel jauh di kiri sumber cahaya (y=21, x=4) harus mendapat tambahan kanal biru */
  const idx = (21 * w + 4) * 4;
  assert.ok(data[idx + 2] > asal[idx + 2], 'Streak biru harus merambat horizontal ke x=4');
});

uji('F9.6 — Orton Glow mencerahkan highlight secara lembut (screen blend)', () => {
  const { w, h, data } = buatFoto();
  const asal = new Uint8ClampedArray(data);
  terapkanOrtonGlowData(data, w, h, 80);
  assert.ok(hitungBeda(asal, data) > w * h * 0.5);
  /* Rata-rata kecerahan harus naik */
  let sA = 0, sB = 0;
  for (let i = 0; i < data.length; i += 4) { sA += asal[i] + asal[i + 1] + asal[i + 2]; sB += data[i] + data[i + 1] + data[i + 2]; }
  assert.ok(sB > sA, 'Orton Glow harus menaikkan luminansi keseluruhan');
});

uji('F9.7 — Thermal FLIR (Ironbow) & Cyan Blueprint', () => {
  assert.equal(VISI_MODE.length, 3);
  const { w, h, data: t } = buatFoto();
  const { data: bp } = buatFoto();
  const { data: asal } = buatFoto();
  terapkanModeVisiData(t, w, h, { mode: 'thermal', kuat: 100 });
  terapkanModeVisiData(bp, w, h, { mode: 'blueprint', kuat: 100 });
  assert.ok(hitungBeda(asal, t) > w * h * 0.7);
  assert.ok(hitungBeda(asal, bp) > w * h * 0.7);
  /* Blueprint dominan biru pada area gelap */
  const darkIdx = (h - 2) * w * 4 + 4;
  assert.ok(bp[darkIdx + 2] > bp[darkIdx], 'Blueprint harus dominan biru');
});

uji('F9.8 — Integrasi Resep, Backward-Compatibility, Panel Efek & Roadmap', () => {
  const awal = resepAwal();
  assert.equal(adaOptikBioskopAktif(awal.efek), false);
  assert.equal(adaEfekAktif(awal.efek), false);

  const n = normalisasiResep({ efek: { airKuat: 140, tinyPlanetPutar: -400, mangaMode: 'ngawur', anamorfWarna: 'emas', visiMode: 'thermal', visiKuat: 80 } });
  assert.equal(n.efek.airKuat, 100);
  assert.equal(n.efek.tinyPlanetPutar, -180);
  assert.equal(n.efek.mangaMode, 'tanpa');
  assert.equal(n.efek.anamorfWarna, 'emas');
  assert.equal(n.efek.visiMode, 'thermal');
  assert.equal(adaEfekAktif(n.efek), true);
  assert.equal(adaOptikBioskopAktif(n.efek), true);

  const htmlLeak = renderPanelEfek(n, { efekSub: 'leak' });
  const htmlDist = renderPanelEfek(n, { efekSub: 'distorsi' });
  const htmlArt = renderPanelEfek(n, { efekSub: 'artistik' });
  assert.ok(htmlLeak.includes('anamorfKuat') && htmlLeak.includes('ortonKuat'));
  assert.ok(htmlDist.includes('airKuat') && htmlDist.includes('tinyPlanetKuat') && htmlDist.includes('vhsKuat') && htmlDist.includes('glitchKuat'));
  assert.ok(htmlArt.includes('data-ft-efek-manga') && htmlArt.includes('data-ft-efek-visi'));

  const rm = fs.readFileSync('docs/foto/ROADMAP-STUDIO-FOTO.md', 'utf8');
  assert.ok(rm.includes('Fase 9 — Optik Bioskop & Artistik *(Selesai)*'));
  assert.ok(rm.includes('**F9.1**') && rm.includes('**F9.7**'));
});

console.log(`\nStudio Foto Fase 9: ${lolos}/8 tes LULUS.`);
