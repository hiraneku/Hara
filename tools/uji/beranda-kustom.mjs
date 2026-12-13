/* Uji Beranda Baru: Kustomisasi Gambar/GIF Atas & Bawah, Gaya Kartu vs Menyatu,
   Agenda Ringkas, Warna Aksen Dinamis, Sheet Atur Beranda, & Integrasi Studio Piksel/Foto. */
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

console.log('=== Uji Beranda Baru & Kustomisasi Visual ===');

await uji('1. beranda-tema.js: normalisasi, simpan/muat Blob GIF, warna aksen otomatis, & reset', async () => {
  const T = await muat('docs/home/beranda-tema.js');
  const norm = T.normalisasiTemaBeranda({
    atas: { posX: 999, posY: -10, zoom: 250, gelap: 100, tinggi: 'tinggi', pixelArt: true },
    bawah: { gaya: 'menyatu', ukuran: 'besar', caption: '   Santai sore   ' },
    aksen: { mode: 'kustom', warna: '#8cc8f0' },
  });
  assert.equal(norm.atas.posX, 100);
  assert.equal(norm.atas.posY, 0);
  assert.equal(norm.atas.zoom, 180);
  assert.equal(norm.atas.gelap, 75);
  assert.equal(norm.atas.tinggi, 'tinggi');
  assert.equal(norm.atas.pixelArt, true);
  assert.equal(norm.bawah.gaya, 'menyatu');
  assert.equal(norm.bawah.ukuran, 'besar');
  assert.equal(norm.bawah.caption, 'Santai sore');
  assert.equal(T.warnaAksenAktif(norm), '#8CC8F0');
  assert.equal(T.hexKeRgbTriplet('#A9CFA6'), '169, 207, 166');

  /* Ekstraksi warna aksen dari piksel biru-ungu (pastel terang untuk latar gelap) */
  const rgba = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < 16; i++) {
    rgba[i * 4] = 80; rgba[i * 4 + 1] = 120; rgba[i * 4 + 2] = 240; rgba[i * 4 + 3] = 255;
  }
  const hexAuto = T.ekstrakWarnaAksenDariRgba(rgba);
  assert.match(hexAuto, /^#[0-9A-F]{6}$/);
  assert.notEqual(hexAuto, '#A9CFA6', 'Warna dominan biru harus menghasilkan aksen biru lembut, bukan default');

  /* Pasang Blob GIF ke slot bawah & atas */
  const gifBlob = new Blob([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])], { type: 'image/gif' });
  await T.pasangMediaKeBeranda('bawah', gifBlob, { pixelArt: true });
  const t1 = T.ambilTemaBeranda();
  assert.equal(t1.bawah.adaMedia, true);
  assert.equal(t1.bawah.pixelArt, true);
  const urlB = await T.muatUrlMediaBeranda('bawah');
  assert.ok(urlB.startsWith('blob:'), 'Object URL terbentuk untuk GIF slot bawah');

  await T.resetSlotBeranda('bawah');
  assert.equal(T.ambilTemaBeranda().bawah.adaMedia, false);
});

await uji('2. Beranda DOM: Hero Atas, Agenda 1 baris ringkas, Bilah 5 Alat, & Slot Bawah (Kartu & Menyatu)', async () => {
  const { berandaView, mulaiBeranda } = await muat('docs/home/beranda.js');
  const { registerViews, go } = await muat('docs/core/router.js');
  const T = await muat('docs/home/beranda-tema.js');
  const { bukaAturBeranda, tutupAturBeranda } = await muat('docs/home/beranda-atur.js');

  registerViews({ home: berandaView }, { home: 'Beranda' });
  mulaiBeranda();
  go('home', { segar: true });
  await new Promise(r => setTimeout(r, 30));

  const d = dom.window.document;
  assert.ok(d.getElementById('bh-img-atas'), 'Slot gambar atas terpasang');
  assert.ok(d.querySelector('[data-bh="atur"]'), 'Tombol Atur Beranda tersedia');
  assert.ok(d.querySelector('.bh-kalender-head .bh-kal-sel'), 'Agenda memakai header 1 baris ringkas dengan select sejajar');
  assert.ok(d.querySelector('.bh-bawah-kosong'), 'Slot bawah tampil sebagai kartu ajakan halus saat kosong');

  /* Pasang GIF ke slot bawah + uji gaya Kartu Estetik vs Menyatu + Pixel Art + Caption */
  const gif = new Blob([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])], { type: 'image/gif' });
  await T.pasangMediaKeBeranda('bawah', gif, { pixelArt: true });
  T.ubahTemaBeranda(t => { t.bawah.gaya = 'menyatu'; t.bawah.ukuran = 'besar'; t.bawah.caption = 'Lofi malam'; return t; });
  await new Promise(r => setTimeout(r, 30));

  const slot = d.getElementById('bh-slot-bawah');
  assert.ok(slot.classList.contains('bh-bawah-menyatu'), 'Gaya Menyatu (Full-Bleed) aktif');
  assert.ok(slot.classList.contains('bh-bawah-besar'), 'Ukuran besar aktif');
  assert.ok(d.getElementById('bh-img-bawah')?.classList.contains('bh-crisp'), 'Mode Pixel Art tajam (.bh-crisp) aktif');
  assert.equal(d.getElementById('bh-bawah-cap')?.textContent, 'Lofi malam');

  /* Uji Sheet Atur Beranda (3 tab & perubahan live) */
  bukaAturBeranda({ tab: 'bawah' });
  const sh = d.getElementById('bh-atur-bg');
  assert.ok(sh, 'Bottom sheet Atur Beranda terbuka');
  sh.querySelector('[data-bha-set="bawah.gaya"][data-val="kartu"]')?.click();
  assert.ok(d.getElementById('bh-slot-bawah').classList.contains('bh-bawah-kartu'), 'Beralih live kembali ke gaya Kartu Estetik');

  sh.querySelector('[data-bha-tab="aksen"]')?.click();
  sh.querySelector('[data-bha-warna="#BEB0F2"]')?.click();
  assert.match(d.getElementById('bh-root').getAttribute('style') || '', /--bh-aksen:#BEB0F2/, 'Warna aksen dinamis diterapkan ke Beranda');
  tutupAturBeranda();
});

await uji('3. Integrasi 1-ketuk Pasang ke Beranda di Studio Piksel & Studio Foto', async () => {
  const px = baca('docs/pixel/layar.js');
  const ft = baca('docs/foto/panel-ekspor.js');
  assert.match(px, /data-px-ke-beranda="atas"/, 'Studio Piksel punya tombol Beranda Atas');
  assert.match(px, /data-px-ke-beranda="bawah"/, 'Studio Piksel punya tombol Beranda Bawah');
  assert.match(px, /pasangMediaKeBeranda\(slot,\s*blob,\s*\{\s*pixelArt:\s*true\s*\}\)/, 'Studio Piksel otomatis mengaktifkan Mode Tajam Pixel Art');

  assert.match(ft, /data-ft-ekspor="beranda-atas"/, 'Studio Foto punya tombol Beranda Atas');
  assert.match(ft, /data-ft-ekspor="beranda-bawah"/, 'Studio Foto punya tombol Beranda Bawah');
  assert.match(ft, /pasangMediaKeBeranda\(slot,\s*hasil\.blob/, 'Studio Foto mengirim hasil edit ke Beranda');
});

console.log(`\nSemua ${lulus}/3 uji Beranda Baru & Kustomisasi Visual LULUS!`);
process.exit(0);
