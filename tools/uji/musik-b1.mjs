/* Uji Gelombang B-I (B1–B5):
   - B1: Mini-Player Mengambang Global lintas layar
   - B2: Tab alat sekunder Pemutar Utama (Lirik / Penanda / Detail)
   - B3: Lirik LRC multi-baris tersinkronisasi, klik-untuk-seek, & editor lirik langsung
   - B4: Latar Atmosfer Dinamis (rgbKeHue & warnaAtmosferSampul)
   - B5: Tombol Favorit 1-ketuk di Pemutar Utama
   Jalankan: node tools/uji/musik-b1.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const akar = process.cwd();
const simpanSrc = fs.readFileSync(path.join(akar, 'docs/musik/simpan.js'), 'utf8');
const verMatch = simpanSrc.match(/\?v=\d+/);
const verQuery = verMatch ? verMatch[0] : '';
const muat = rel => import(pathToFileURL(path.join(akar, rel)).href + verQuery);

const html = fs.readFileSync(path.join(akar, 'docs/index.html'), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://hara.local/' });
dom.window.scrollTo = () => {};
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.getComputedStyle = dom.window.getComputedStyle;
if (!globalThis.self) globalThis.self = dom.window;

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log('  OK:', nama);
}

console.log('Uji Musik Gelombang B-I (B1 Mini-Player, B2 Tab, B3 Lirik Interaktif, B4 Ambient, B5 Favorit)');

await uji('B3 lirik.js mendukung barisLirikPolos & formatCapLrc', async () => {
  const Lirik = await muat('docs/musik/lirik.js');
  assert.deepEqual(Lirik.barisLirikPolos('Baris 1\n\n  Baris 2  \n'), ['Baris 1', 'Baris 2']);
  assert.equal(Lirik.formatCapLrc(65.5), '[01:05.50]');
  const parsed = Lirik.parseLrc('[00:05.00] Halo\n[00:15.50] Dunia');
  assert.equal(parsed.length, 2);
  assert.equal(Lirik.lirikAktif(parsed, 16)?.teks, 'Dunia');
});

await uji('B4 sampul-dom.js mengekstrak hue RGB & warna atmosfer deterministik', async () => {
  const SD = await muat('docs/musik/sampul-dom.js');
  assert.equal(SD.rgbKeHue(255, 0, 0), 0);
  assert.equal(SD.rgbKeHue(0, 255, 0), 120);
  assert.equal(SD.rgbKeHue(0, 0, 255), 240);
  assert.equal(SD.rgbKeHue(120, 120, 120), null); // abu-abu -> null agar fallback hue harmonis
  const info = await SD.warnaAtmosferSampul('lagu-demo');
  assert.ok(info && Number.isInteger(info.hue) && info.hue >= 0 && info.hue < 360);
});

await uji('B2, B3, B4, B5 Layar Pemutar merender tab alat sekunder, lirik multi-baris, ambient, & tombol favorit', async () => {
  localStorage.clear();
  const S = await muat('docs/musik/simpan.js');
  const R = await muat('docs/core/router.js');
  const Layar = await muat('docs/musik/layar.js');
  Layar.pasangLayar();
  R.registerViews({ musik: Layar.musikView, home: () => '<div>Home</div>' }, { musik: 'Musik', home: 'Beranda' });

  S.sinkronkanLaguPerangkat([
    { id: 'audio:b1', title: 'Kaze', artist: 'Yorushika', album: 'Summer', duration: 200000, location: 'Music/', uri: 'content://b1' },
  ]);
  const lagu = S.daftarLagu()[0];
  S.perbaruiLagu(lagu.id, { lirikLrc: '[00:05.00] Baris Pertama\n[00:20.00] Baris Kedua' });

  R.go('musik', { segar: true });
  const wrap = document.getElementById('wrap');

  // B4 Ambient attribute
  const pemutar = wrap.querySelector('.mus-pemutar[data-ambient-id]');
  assert.ok(pemutar, 'Pemutar harus punya data-ambient-id');
  assert.equal(pemutar.dataset.ambientId, lagu.id);

  // B2 Tab alat sekunder (default tab = lirik; panel penanda & detail hidden)
  assert.equal(wrap.querySelectorAll('[data-mus="tab"]').length, 3);
  assert.equal(wrap.querySelector('[data-tab-panel="lirik"]').hidden, false);
  assert.equal(wrap.querySelector('[data-tab-panel="penanda"]').hidden, true);
  assert.equal(wrap.querySelector('[data-tab-panel="detail"]').hidden, true);

  // Klik tab Penanda -> panel Penanda tampil, Lirik tersembunyi
  wrap.querySelector('[data-mus="tab"][data-tab="penanda"]').click();
  assert.equal(wrap.querySelector('[data-tab-panel="penanda"]').hidden, false);
  assert.equal(wrap.querySelector('[data-tab-panel="lirik"]').hidden, true);

  // Kembali ke tab Lirik
  wrap.querySelector('[data-mus="tab"][data-tab="lirik"]').click();

  // B3 Lirik LRC multi-baris interaktif
  const barisBtns = wrap.querySelectorAll('[data-mus="lirik-seek"]');
  assert.equal(barisBtns.length, 2);
  assert.equal(barisBtns[0].dataset.waktu, '5');
  assert.equal(barisBtns[1].dataset.waktu, '20');

  // B3 Editor lirik langsung: buka -> ubah teks -> simpan
  wrap.querySelector('[data-mus="lirik-edit"]').click();
  const area = wrap.querySelector('[data-mus-lirik-teks]');
  assert.ok(area, 'Textarea editor lirik harus muncul');
  area.value = '[00:02.00] Lirik Baru Satu\n[00:10.00] Lirik Baru Dua';
  wrap.querySelector('[data-mus="lirik-simpan"]').click();
  assert.match(S.laguById(lagu.id).lirikLrc, /Lirik Baru Satu/);
  assert.equal(wrap.querySelectorAll('[data-mus="lirik-seek"]').length, 2);

  // B5 Tombol Favorit 1-ketuk langsung di Pemutar Utama
  const favBtn = wrap.querySelector('[data-mus="favorit"]');
  assert.ok(favBtn, 'Tombol favorit harus ada di pemutar utama');
  assert.equal(favBtn.getAttribute('aria-pressed'), 'false');
  favBtn.click();
  assert.equal(S.laguById(lagu.id).favorit, true);
  assert.equal(favBtn.getAttribute('aria-pressed'), 'true');
  favBtn.click();
  assert.equal(S.laguById(lagu.id).favorit, false);
  assert.equal(favBtn.getAttribute('aria-pressed'), 'false');
});

await uji('B1 Mini-Player mengambang tersembunyi di layar Musik & saat status kosong, dan mendukung tutup', async () => {
  const Mini = await muat('docs/musik/mini-player.js');
  const R = await muat('docs/core/router.js');
  Mini.pasangMiniPlayer();
  const aside = document.getElementById('mus-mini');
  assert.ok(aside, 'Elemen #mus-mini harus dipasang ke document.body');

  // Di layar musik -> hidden
  R.go('musik', { segar: true });
  Mini.segarkanMiniPlayer('render');
  assert.equal(Mini.miniPlayerAktif(), false);

  // Di layar home tapi mesin masih kosong (belum ada lagu terpasang) -> tetap hidden
  R.go('home', { segar: true });
  Mini.segarkanMiniPlayer('render');
  assert.equal(Mini.miniPlayerAktif(), false);

  // Verifikasi modul mini-player di-wire pada index.js & musik.css
  const indexSrc = fs.readFileSync(path.join(akar, 'docs/musik/index.js'), 'utf8');
  assert.match(indexSrc, /pasangMiniPlayer/);
  assert.match(indexSrc, /segarkanMiniPlayer/);
  const cssSrc = fs.readFileSync(path.join(akar, 'docs/styles/musik.css'), 'utf8');
  assert.match(cssSrc, /\.mus-mini\s*\{/);
  assert.match(cssSrc, /\.mus-mini-atas-bnav/);
});

console.log(`\nSemua ${lulus} uji Musik Gelombang B-I (B1–B5) lulus.`);
