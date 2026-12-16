/* Uji Beranda Baru (Fase 1 & 2):
   - 3 Slot Media Offline (Atas, Latar Dasar, Bawah) termasuk GIF & Pixel Art (.bh-crisp)
   - 5 Mode Latar Dasar (Bawaan, Serasi Otomatis, Gradasi, Lanjut Atas + Blur, Gambar/GIF) + 4 Pola Tekstur
   - Kepekatan Kartu Kaca (--bh-kartu-op) & Warna Aksen Dinamis (--bh-aksen)
   - Gaya Slot Bawah Kartu Estetik vs Menyatu Full-Bleed
   - Perbaikan Status Bar Android Edge-to-Edge (.bh-android)
   - Bottom Sheet Atur Beranda 4 Tab & Integrasi 1-ketuk Studio Piksel / Studio Foto */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const baca = rel => readFileSync(resolve(ROOT, rel), 'utf8');
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href);

const html = baca('docs/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const dom = new JSDOM(html, { url: 'https://hara.local/' });
globalThis.window = dom.window;
globalThis.self = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = id => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
if (!globalThis.URL.createObjectURL) {
  let seq = 0;
  globalThis.URL.createObjectURL = () => `blob:hara-test-${++seq}`;
  globalThis.URL.revokeObjectURL = () => {};
}

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Beranda Baru (Fase 1 & 2) ===');

await uji('1. beranda-tema.js: normalisasi 3 slot, ekstraksi aksen & latar serasi, gradasi, kartu.opasitas', async () => {
  const T = await muat('docs/home/beranda-tema.js');
  const norm = T.normalisasiTemaBeranda({
    atas: { posX: 999, posY: -10, zoom: 250, gelap: 100, tinggi: 'tinggi', pixelArt: true },
    latar: { mode: 'gradasi', preset: 'plum', blur: 99, gelap: 95, pola: 'pijar' },
    bawah: { gaya: 'menyatu', ukuran: 'besar', caption: '   Santai sore   ' },
    kartu: { opasitas: 5 },
    aksen: { mode: 'kustom', warna: '#8cc8f0' },
  });
  assert.equal(norm.widget.jarak, "nyaman");
  for (const jarak of ["ringkas", "nyaman", "lapang"]) {
    assert.equal(T.normalisasiTemaBeranda({ widget: { jarak } }).widget.jarak, jarak);
  }
  assert.equal(norm.atas.posX, 100);
  assert.equal(norm.atas.posY, 0);
  assert.equal(norm.atas.zoom, 180);
  assert.equal(norm.atas.gelap, 75);
  assert.equal(norm.atas.tinggi, 'tinggi');
  assert.equal(norm.atas.pixelArt, true);
  assert.equal(norm.latar.mode, 'gradasi');
  assert.equal(norm.latar.preset, 'plum');
  assert.equal(norm.latar.blur, 24);
  assert.equal(norm.latar.gelap, 88);
  assert.equal(norm.latar.pola, 'pijar');
  assert.equal(norm.kartu.opasitas, 18, 'Opasitas kartu di-clamp ke rentang 18–82');
  assert.equal(norm.bawah.gaya, 'menyatu');
  assert.equal(norm.bawah.ukuran, 'besar');
  assert.equal(norm.bawah.caption, 'Santai sore');
  assert.equal(T.warnaAksenAktif(norm), '#8CC8F0');
  assert.equal(T.hexKeRgbTriplet('#A9CFA6'), '169, 207, 166');

  const grad = T.pasanganGradasiLatar(norm);
  assert.match(grad.c1, /^#[0-9A-F]{6}$/);
  assert.match(grad.c2, /^#[0-9A-F]{6}$/);

  /* Ekstraksi aksen & warna latar gelap serasi dari piksel biru-ungu */
  const rgba = new Uint8ClampedArray(64 * 4);
  for (let i = 0; i < 64; i++) {
    rgba[i * 4] = 80; rgba[i * 4 + 1] = 120; rgba[i * 4 + 2] = 240; rgba[i * 4 + 3] = 255;
  }
  const hexAuto = T.ekstrakWarnaAksenDariRgba(rgba);
  const hexLatar = T.ekstrakWarnaLatarDariRgba(rgba, 8, 8);
  assert.match(hexAuto, /^#[0-9A-F]{6}$/);
  assert.match(hexLatar, /^#[0-9A-F]{6}$/);
  assert.notEqual(hexAuto, '#A9CFA6');
  assert.notEqual(hexLatar, '#14171A');

  /* Pasang Blob GIF ke slot 'latar' dan 'bawah', lalu reset */
  const gifBlob = new Blob([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])], { type: 'image/gif' });
  await T.pasangMediaKeBeranda('latar', gifBlob, { pixelArt: true });
  let t1 = T.ambilTemaBeranda();
  assert.equal(t1.latar.adaMedia, true);
  assert.equal(t1.latar.mode, 'gambar', 'Memasang media ke slot latar otomatis mengaktifkan mode gambar');
  assert.equal(t1.latar.pixelArt, true);
  assert.ok((await T.muatUrlMediaBeranda('latar')).startsWith('blob:'));

  await T.resetSlotBeranda('latar');
  t1 = T.ambilTemaBeranda();
  assert.equal(t1.latar.adaMedia, false);
  assert.equal(t1.latar.mode, 'bawaan');

  await T.pasangMediaKeBeranda('bawah', gifBlob, { pixelArt: true });
  assert.equal(T.ambilTemaBeranda().bawah.adaMedia, true);
  await T.resetSlotBeranda('bawah');
  assert.equal(T.ambilTemaBeranda().bawah.adaMedia, false);
});

await uji('2. Beranda DOM: 5 mode latar, tekstur/pola, opasitas kartu, Android safe-area, & Sheet 4 tab', async () => {
  /* Simulasikan Android Capacitor WebView untuk memastikan .bh-android terpasang */
  dom.window.Capacitor = { getPlatform: () => 'android' };

  const { berandaView, mulaiBeranda } = await muat('docs/home/beranda.js');
  const { registerViews, go } = await muat('docs/core/router.js');
  const T = await muat('docs/home/beranda-tema.js');
  const { bukaAturBeranda, tutupAturBeranda } = await muat('docs/home/beranda-atur.js');

  registerViews({ home: berandaView }, { home: 'Beranda' });
  mulaiBeranda();
  go('home', { segar: true });
  await new Promise(r => setTimeout(r, 30));

  const d = dom.window.document;
  assert.ok(d.getElementById('bh-root')?.classList.contains('bh-android'), 'Kelas .bh-android aktif di Android Capacitor agar topbar tidak bertabrakan dengan status bar');
  assert.ok(d.getElementById('bh-bg-layer'), 'Lapisan latar dasar penuh layar terpasang');
  assert.ok(d.getElementById('bh-img-atas'), 'Slot gambar atas terpasang');
  assert.ok(d.querySelector('[data-bh="atur"]'), 'Tombol Atur Beranda tersedia');
  assert.ok(d.querySelector('.bh-kalender-head .bh-kal-sel'), 'Agenda memakai header 1 baris ringkas');

  /* Uji Sheet 4 tab: tab Latar (mode lanjut, gradasi, pola) & tab Gaya (opasitas kartu & aksen) */
  bukaAturBeranda({ tab: 'latar' });
  const sh = d.getElementById('bh-atur-bg');
  assert.ok(sh, 'Bottom sheet Atur Beranda terbuka');
  assert.equal(sh.querySelectorAll('[data-bha-tab]').length, 5, 'Bottom sheet memiliki 5 tab (Atas, Latar, Bawah, Widget, Gaya)');

  /* Mode Lanjut Atas (memakai gambar atas sebagai latar blur penuh layar) */
  sh.querySelector('[data-bha-set="latar.mode"][data-val="lanjut"]')?.click();
  await new Promise(r => setTimeout(r, 30));
  assert.ok(d.getElementById('bh-bg-layer').classList.contains('bh-bg-lanjut'), 'Mode Lanjut Atas aktif');
  assert.equal(d.getElementById('bh-img-latar').hidden, false, 'Gambar latar tampil saat mode Lanjut Atas');

  /* Mode Gradasi + Preset Samudra + Pola Pijar */
  sh.querySelector('[data-bha-set="latar.mode"][data-val="gradasi"]')?.click();
  sh.querySelector('[data-bha-preset-latar="samudra"]')?.click();
  sh.querySelector('[data-bha-set="latar.pola"][data-val="pijar"]')?.click();
  await new Promise(r => setTimeout(r, 20));
  const bgLayer = d.getElementById('bh-bg-layer');
  assert.ok(bgLayer.classList.contains('bh-bg-gradasi'), 'Mode Gradasi aktif');
  assert.ok(bgLayer.classList.contains('bh-pola-pijar'), 'Pola Pijar aktif');

  /* Tab Gaya: slider Kepekatan kartu kaca + warna aksen */
  sh.querySelector('[data-bha-tab="aksen"]')?.click();
  const rngOp = sh.querySelector('[data-bha-rng="kartu.opasitas"]');
  assert.ok(rngOp, 'Slider kepekatan kartu kaca tersedia di tab Gaya');
  rngOp.value = '34';
  rngOp.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.match(d.getElementById('bh-root').getAttribute('style') || '', /--bh-kartu-op:0\.34/, 'Opasitas kartu kaca live diterapkan ke Beranda');

  sh.querySelector('[data-bha-warna="#BEB0F2"]')?.click();
  assert.match(d.getElementById('bh-root').getAttribute('style') || '', /--bh-aksen:#BEB0F2/, 'Warna aksen dinamis diterapkan');

  /* Pasang GIF ke slot bawah & cek gaya Menyatu + Pixel Art */
  const gif = new Blob([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])], { type: 'image/gif' });
  await T.pasangMediaKeBeranda('bawah', gif, { pixelArt: true });
  T.ubahTemaBeranda(t => { t.bawah.gaya = 'menyatu'; t.bawah.ukuran = 'besar'; t.bawah.caption = 'Lofi malam'; return t; });
  await new Promise(r => setTimeout(r, 30));
  const slot = d.getElementById('bh-slot-bawah');
  assert.ok(slot.classList.contains('bh-bawah-menyatu'), 'Gaya Menyatu aktif');
  assert.ok(d.getElementById('bh-img-bawah')?.classList.contains('bh-crisp'), 'Mode Pixel Art tajam (.bh-crisp) aktif');
  assert.equal(d.getElementById('bh-bawah-cap')?.textContent, 'Lofi malam');

  tutupAturBeranda();
  delete dom.window.Capacitor;
});

await uji('3. Integrasi 1-ketuk Pasang ke Beranda (Atas, Latar, Bawah) di Studio Piksel & Studio Foto', async () => {
  const px = baca('docs/pixel/layar.js');
  const ft = baca('docs/foto/panel-ekspor.js');
  const css = baca('docs/styles/beranda.css');
  assert.match(px, /data-px-ke-beranda="atas"/, 'Studio Piksel punya tombol Beranda Atas');
  assert.match(px, /data-px-ke-beranda="latar"/, 'Studio Piksel punya tombol Beranda Latar');
  assert.match(px, /data-px-ke-beranda="bawah"/, 'Studio Piksel punya tombol Beranda Bawah');
  assert.match(px, /pasangMediaKeBeranda\(slot,\s*blob,\s*\{\s*pixelArt:\s*true\s*\}\)/);

  assert.match(ft, /data-ft-ekspor="beranda-atas"/, 'Studio Foto punya tombol Beranda Atas');
  assert.match(ft, /data-ft-ekspor="beranda-latar"/, 'Studio Foto punya tombol Beranda Latar');
  assert.match(ft, /data-ft-ekspor="beranda-bawah"/, 'Studio Foto punya tombol Beranda Bawah');

  assert.match(css, /body\.layar-beranda\s+\.head\s*\{\s*display:\s*none/, 'Bar atas (.head) tetap disembunyikan di Beranda');
  assert.match(css, /body\.layar-beranda\s+\.page\s*\{[^}]*padding:\s*0/, 'Padding .page dinolkan di Beranda agar hero full-bleed');
  assert.match(css, /\.bh-kalender-head\s*\{/, 'Styling header kartu Agenda (.bh-kalender-head) tetap utuh');
  assert.match(css, /\.bh-kal-sel\s*\{/, 'Styling dropdown Agenda (.bh-kal-sel) tetap utuh');
  assert.match(css, /\.bh-sapa\s*\{[^}]*font-family:\s*var\(--serif\)/, 'Tipografi serif .bh-sapa tetap utuh');
  assert.match(css, /\.beranda\.bh-android\s+\.bh-hero/, 'CSS perbaikan padding safe-area status bar Android tersedia');
  assert.match(css, /mask-image:\s*linear-gradient/, 'Hero & slot bawah menyatu melebur mulus ke latar dasar via mask-image');
});

console.log(`\nSemua ${lulus}/3 uji Beranda Baru (Fase 1 & 2) LULUS!`);
process.exit(0);
