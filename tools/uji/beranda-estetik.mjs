/**
 * Uji otomatis Beranda Paket 1 — Estetika Visual, Atmosfer Hidup & Optimasi Performa:
 *   1. Fungsi murni faseWaktuSekarang & tentukanPartikelEfektif (termasuk auto + mode hemat)
 *   2. Normalisasi tema baru (font, partikel, gerak, polaroid/film, nuansaWaktu)
 *   3. Ganti live 4 Font Hero, Partikel Atmosfer, Nuansa Waktu, & Mode Ringan
 *   4. Bingkai Slot Bawah Polaroid & Film 35mm + caption
 *   5. Sticky Glass Mini-Bar saat scroll + buka Spotlight dari Mini-Bar
 *   6. Audit regresi performa CSS (contain: strict, tanpa backdrop-filter di item rail, tanpa SVG drop-shadow)
 */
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
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = id => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

const verMatch = baca('docs/home/beranda.js').match(/\?v=(\d+)/);
const qs = verMatch ? `?v=${verMatch[1]}` : '';
const muatV = rel => import(pathToFileURL(resolve(ROOT, rel)).href + qs);

const atm = await muatV('docs/home/beranda-atmosfer.js');
const temaMod = await muatV('docs/home/beranda-tema.js');
const { registerViews, go } = await muatV('docs/core/router.js');
const berandaMod = await muat('docs/home/beranda.js');
const aturMod = await muatV('docs/home/beranda-atur.js');

let lolos = 0;
let gagal = 0;
async function tes(nama, fn) {
  try {
    await fn();
    lolos++;
    console.log('✓', nama);
  } catch (err) {
    gagal++;
    console.error('✗', nama);
    console.error(' ', err.stack || err.message);
  }
}

registerViews({ home: berandaMod.berandaView }, { home: 'Beranda' });
berandaMod.mulaiBeranda();
go('home', { segar: true });
await new Promise(r => setTimeout(r, 25));

await tes('1. faseWaktuSekarang & tentukanPartikelEfektif akurat (termasuk cuaca hujan & mode hemat)', () => {
  assert.equal(atm.faseWaktuSekarang(new Date(2026, 5, 1, 7, 30)), 'pagi');
  assert.equal(atm.faseWaktuSekarang(new Date(2026, 5, 1, 13, 0)), 'siang');
  assert.equal(atm.faseWaktuSekarang(new Date(2026, 5, 1, 17, 15)), 'senja');
  assert.equal(atm.faseWaktuSekarang(new Date(2026, 5, 1, 22, 0)), 'malam');

  assert.equal(atm.tentukanPartikelEfektif('auto', { cuacaIkon: 'rain', jam: 13 }), 'hujan');
  assert.equal(atm.tentukanPartikelEfektif('auto', { cuacaIkon: 'sun', jam: 21 }), 'bintang');
  assert.equal(atm.tentukanPartikelEfektif('auto', { cuacaIkon: 'sun', jam: 10 }), 'kunang');
  assert.equal(atm.tentukanPartikelEfektif('sakura', { hemat: true }), 'mati', 'Mode hemat selalu mematikan partikel');
});

await tes('2. Normalisasi font, partikel, gerak, polaroid/film, & nuansaWaktu', () => {
  const n = temaMod.normalisasiTemaBeranda({
    latar: { nuansaWaktu: true },
    bawah: { gaya: 'polaroid' },
    hero: { font: 'serif', partikel: 'sakura', gerak: 'hemat' },
  });
  assert.equal(n.latar.nuansaWaktu, true);
  assert.equal(n.bawah.gaya, 'polaroid');
  assert.equal(n.hero.font, 'serif');
  assert.equal(n.hero.partikel, 'sakura');
  assert.equal(n.hero.gerak, 'hemat');

  const nFilm = temaMod.normalisasiTemaBeranda({ bawah: { gaya: 'film' }, hero: { font: 'ngawur', partikel: 'ngawur' } });
  assert.equal(nFilm.bawah.gaya, 'film');
  assert.equal(nFilm.hero.font, 'sans');
  assert.equal(nFilm.hero.partikel, 'mati');
});

await tes('3. Live toggle 4 Font Hero, Partikel Atmosfer, Nuansa Waktu, & Mode Ringan', () => {
  aturMod.bukaAturBeranda({ tab: 'aksen' });
  const sh = document.getElementById('bh-atur-bg');
  const root = document.getElementById('bh-root');

  for (const f of ['serif', 'mono', 'santai', 'sans']) {
    sh.querySelector(`[data-bha-set="hero.font"][data-val="${f}"]`)?.click();
    assert.ok(root.classList.contains(`bh-font-${f}`), `Kelas .bh-font-${f} aktif`);
  }

  // Aktifkan Partikel Sakura -> kanvas aktif
  sh.querySelector('[data-bha-set="hero.partikel"][data-val="sakura"]')?.click();
  const cv = document.getElementById('bh-partikel-canvas');
  assert.equal(cv.dataset.partikel, 'sakura');
  assert.equal(cv.hidden, false);

  // Aktifkan Mode Ringan -> kelas bh-gerak-hemat aktif & kanvas partikel otomatis mati
  sh.querySelector('[data-bha-set="hero.gerak"][data-val="hemat"]')?.click();
  assert.ok(root.classList.contains('bh-gerak-hemat'));
  assert.equal(cv.dataset.partikel, 'mati');
  assert.equal(cv.hidden, true);

  // Kembalikan ke Halus
  sh.querySelector('[data-bha-set="hero.gerak"][data-val="halus"]')?.click();
  assert.ok(root.classList.contains('bh-gerak-halus'));

  // Pindah ke tab Latar & nyalakan Nuansa Adaptif Waktu
  sh.querySelector('[data-bha-tab="latar"]')?.click();
  const chkWaktu = sh.querySelector('[data-bha-chk="latar.nuansaWaktu"]');
  chkWaktu.checked = true;
  chkWaktu.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.match(root.className, /bh-waktu-(pagi|siang|senja|malam)/, 'Kelas fase waktu aktif pada #bh-root');
  aturMod.tutupAturBeranda();
});

await tes('4. Bingkai Estetik Slot Bawah: Polaroid & Film 35mm', () => {
  temaMod.ubahTemaBeranda(t => {
    t.bawah.tampil = true;
    t.bawah.adaMedia = true;
    t.bawah.caption = 'Senja di Balikpapan';
    return t;
  });

  const pemicu = document.createElement('button');
  document.body.append(pemicu);
  pemicu.focus();
  aturMod.bukaAturBeranda({ tab: 'bawah' });
  const sh = document.getElementById('bh-atur-bg');

  sh.querySelector('[data-bha-set="bawah.gaya"][data-val="polaroid"]')?.click();
  const slotPol = document.getElementById('bh-slot-bawah');
  assert.ok(slotPol?.classList.contains('bh-bawah-polaroid'), 'Bingkai Polaroid terpasang');
  assert.equal(slotPol.querySelector('.bh-pol-cap')?.textContent, 'Senja di Balikpapan');

  sh.querySelector('[data-bha-set="bawah.gaya"][data-val="film"]')?.click();
  const slotFilm = document.getElementById('bh-slot-bawah');
  assert.ok(slotFilm?.classList.contains('bh-bawah-film'), 'Bingkai Film 35mm terpasang');
  assert.equal(slotFilm.querySelectorAll('.bh-film-perf').length, 2, 'Film 35mm memiliki 2 rel perforasi');
  assert.equal(slotFilm.querySelector('.bh-film-stamp')?.textContent, 'HARA · 35MM');
  assert.equal(slotFilm.querySelector('.bh-film-cap')?.textContent, 'Senja di Balikpapan');
  const tekan = key => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
  assert.equal(document.activeElement.dataset.bhaTab, 'bawah');
  tekan('ArrowRight');
  assert.equal(document.activeElement.dataset.bhaTab, 'widget');
  sh.querySelector('[data-bha="intip"]').click();
  assert.ok(sh.querySelector('.bh-sh-panel').hasAttribute('inert'));
  tekan('Escape');
  assert.equal(document.activeElement.dataset.bha, 'intip');
  tekan('Escape');
  assert.equal(document.activeElement, pemicu);
  pemicu.remove();
});

await tes('5. Sticky Glass Mini-Bar muncul saat scroll & tombol cari membuka Spotlight', async () => {
  const bar = document.getElementById('bh-sticky-bar');
  assert.ok(bar && !bar.classList.contains('tampil'), 'Sticky bar tersembunyi di puncak');

  Object.defineProperty(window, 'scrollY', { value: 240, configurable: true });
  window.dispatchEvent(new dom.window.Event('scroll'));
  await new Promise(r => setTimeout(r, 25));
  assert.ok(bar.classList.contains('tampil'), 'Sticky bar muncul setelah scroll melewati Hero');

  // Klik tombol Cari di Sticky Mini-Bar -> Spotlight Modal terbuka
  bar.querySelector('[data-bh="sticky-cari"]')?.click();
  assert.ok(document.getElementById('bh-sp-bg'), 'Tombol cari pada Sticky Mini-Bar membuka Spotlight');
  document.querySelector('#bh-sp-bg [data-tutup]')?.click();

  // Scroll kembali ke puncak -> Sticky bar tersembunyi
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  window.dispatchEvent(new dom.window.Event('scroll'));
  await new Promise(r => setTimeout(r, 25));
  assert.ok(!bar.classList.contains('tampil'), 'Sticky bar hilang kembali di atas');
});

await tes('6. Audit regresi optimasi performa CSS', () => {
  const css = baca('docs/styles/beranda.css');
  assert.match(css, /\.bh-bg-layer\s*\{[\s\S]*?contain:\s*strict;/, '.bh-bg-layer memiliki contain: strict');
  assert.match(css, /\.bh-ln-rail\s+\.bh-ln-card\s*\{[\s\S]*?backdrop-filter:\s*none;/, 'Kartu di dalam rail horizontal bebas backdrop-filter berlapis');
  assert.doesNotMatch(css, /\.bh-bn-bar\s*\{[^}]*drop-shadow/, 'SVG progress ring tidak memakai filter drop-shadow mahal');
  assert.match(css, /\.beranda\.bh-gerak-hemat\s+\.bh-kartu/, 'Mode Ringan mematikan blur berat');
});

console.log(`\nHasil uji Beranda Paket 1 (Estetika & Performa): ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
