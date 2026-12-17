/**
 * Uji otomatis Paket 5.5 Beranda — Poles Visual & Kustomisasi Lanjut:
 *   1. 3 Tema Kurasi Baru (Nordic Frost, Autumn Tea, Obsidian Studio → total 8)
 *   2. Efek "Liquid Glass Rim" (kartu.rim & .bh-rim-on)
 *   3. Jam Analog & Flip Clock di Hero + hitungSudutJarumJam + transisi in-place
 *   4. Mode StandBy 5 Gaya Jam (tipis → editorial → mono → analog → flip)
 *   5. Ekspor & Impor Setup Tema (.hara-home.json) + validasi ketat & jaga media lokal
 *   6. Sheet Atur Beranda tab Gaya & Aksen (8 tema, 5 jam, rim toggle, ekspor/impor)
 *   7. Paritas CSS & i18n EN/JA untuk Paket 5.5
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/home/beranda.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM(`<!doctype html><html><body>
  <div id="app">
    <div id="home-view"><div id="home-body"></div></div>
    <div id="note-view"></div>
  </div>
</body></html>`, { url: 'http://localhost/' });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.requestAnimationFrame = cb => { cb(16); return 1; };
globalThis.cancelAnimationFrame = () => {};
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
try { globalThis.navigator = dom.window.navigator; } catch {}

const routerMod = await muat('docs/core/router.js');
const temaMod = await muat('docs/home/beranda-tema.js');
const berandaMod = await muat('docs/home/beranda.js');
const standbyMod = await muat('docs/home/beranda-standby.js');
const aturMod = await muat('docs/home/beranda-atur.js');
const { EN: en } = await muat('docs/core/bahasa-en.js');
const { JA: ja } = await muat('docs/core/bahasa-ja.js');

function mountBeranda() {
  document.getElementById('home-body').innerHTML = berandaMod.berandaView();
  berandaMod.mulaiBeranda();
}

routerMod.go('home');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

console.log('Uji Paket 5.5 Beranda — Poles Visual & Kustomisasi Lanjut:');

await uji('1. 8 Tema Kurasi lengkap (termasuk Nordic Frost, Autumn Tea, Obsidian Studio)', () => {
  localStorage.clear();
  assert.equal(temaMod.TEMA_KURASI_BERANDA.length, 8);
  const ids = temaMod.TEMA_KURASI_BERANDA.map(x => x.id);
  assert.ok(ids.includes('nordic'), 'Tema nordic harus ada');
  assert.ok(ids.includes('autumn'), 'Tema autumn harus ada');
  assert.ok(ids.includes('obsidian'), 'Tema obsidian harus ada');

  const tNordic = temaMod.terapkanTemaKurasi('nordic');
  assert.equal(tNordic.hero.jam, 'flip');
  assert.equal(tNordic.kartu.rim, true);
  assert.equal(tNordic.kartu.gaya, 'bening');

  const tAutumn = temaMod.terapkanTemaKurasi('autumn');
  assert.equal(tAutumn.hero.jam, 'tipis');
  assert.equal(tAutumn.hero.font, 'serif');
  assert.equal(tAutumn.kartu.gaya, 'garis');

  const tObs = temaMod.terapkanTemaKurasi('obsidian');
  assert.equal(tObs.hero.jam, 'analog');
  assert.equal(tObs.hero.font, 'sans');
  assert.equal(tObs.kartu.gaya, 'kaca');
});

await uji('2. Liquid Glass Rim (kartu.rim & kelas .bh-rim-on di root Beranda)', () => {
  localStorage.clear();
  const t0 = temaMod.ambilTemaBeranda();
  assert.equal(t0.kartu.rim, true, 'Default kartu.rim harus aktif');
  mountBeranda();
  assert.ok(document.querySelector('#bh-root')?.classList.contains('bh-rim-on'));

  const t1 = temaMod.ubahTemaBeranda(t => { t.kartu.rim = false; return t; });
  assert.equal(t1.kartu.rim, false);
  assert.ok(!document.querySelector('#bh-root')?.classList.contains('bh-rim-on'));
});

await uji('3. hitungSudutJarumJam akurat di 03:15:30 & 12:00:00', () => {
  const s1 = berandaMod.hitungSudutJarumJam(new Date(2026, 11, 11, 3, 15, 30));
  assert.equal(s1.jamDeg, 97.5);
  assert.equal(s1.menitDeg, 93);
  assert.equal(s1.detikDeg, 180);

  const s0 = berandaMod.hitungSudutJarumJam(new Date(2026, 11, 11, 12, 0, 0));
  assert.equal(s0.jamDeg, 0);
  assert.equal(s0.menitDeg, 0);
  assert.equal(s0.detikDeg, 0);
});

await uji('4. Hero render Jam Analog SVG & Flip Clock split-flap + transisi in-place', () => {
  localStorage.clear();
  temaMod.ubahTemaBeranda(t => { t.hero.jam = 'analog'; return t; });
  mountBeranda();

  const jamA = document.querySelector('#bh-jam');
  assert.ok(jamA, '#bh-jam harus dirender di mode analog');
  assert.equal(jamA.dataset.jamMode, 'analog');
  assert.ok(jamA.querySelector('.bh-jam-svg'), 'SVG jam analog harus ada');
  assert.ok(jamA.querySelector('#bh-jam-hj') && jamA.querySelector('#bh-jam-hm-arm') && jamA.querySelector('#bh-jam-hs'));

  // Pindah ke mode flip secara dinamis (terpicu segarkanTemaDOM)
  temaMod.ubahTemaBeranda(t => { t.hero.jam = 'flip'; return t; });
  const jamF = document.querySelector('#bh-jam');
  assert.ok(jamF, '#bh-jam harus ada setelah ganti ke flip');
  assert.equal(jamF.dataset.jamMode, 'flip');
  assert.ok(jamF.querySelector('#bh-jam-fh') && jamF.querySelector('#bh-jam-fm') && jamF.querySelector('#bh-jam-det'));

  // Pindah ke mati
  temaMod.ubahTemaBeranda(t => { t.hero.jam = 'mati'; return t; });
  assert.equal(document.querySelector('#bh-jam'), null);
});

await uji('5. StandBy: galeri 10 gaya dan kompatibilitas lima jam awal', () => {
  localStorage.clear();
  assert.deepEqual([...standbyMod.GAYA_JAM_STANDBY], ['tipis', 'editorial', 'mono', 'analog', 'flip', 'minimal', 'orbital', 'stacked', 'neon', 'oled']);

  standbyMod.bukaStandBy();
  const bg = document.querySelector('#bh-standby-bg');
  assert.ok(bg, 'Overlay StandBy harus muncul');
  const btnGaya = bg.querySelector('[data-sb="gaya"]');
  assert.ok(btnGaya);

  assert.ok(bg.classList.contains('bh-sb-tipis'));
  btnGaya.click();
  bg.querySelector('[data-jam="editorial"]').click();
  assert.ok(bg.classList.contains('bh-sb-editorial'));
  btnGaya.click();
  bg.querySelector('[data-jam="mono"]').click();
  assert.ok(bg.classList.contains('bh-sb-mono'));
  btnGaya.click();
  bg.querySelector('[data-jam="analog"]').click();
  assert.ok(bg.classList.contains('bh-sb-analog'));
  assert.ok(bg.querySelector('.bh-sb-analog-svg'));
  btnGaya.click();
  bg.querySelector('[data-jam="flip"]').click();
  assert.ok(bg.classList.contains('bh-sb-flip'));
  assert.ok(bg.querySelector('#bh-sb-fh') && bg.querySelector('#bh-sb-fm') && bg.querySelector('#bh-sb-fs'));
  for (const id of standbyMod.GAYA_JAM_STANDBY.slice(5)) {
    btnGaya.click();
    const item = bg.querySelector(`[data-jam="${id}"]`);
    item.click();
    assert.equal(item.getAttribute("aria-pressed"),"true");
    assert.ok(bg.classList.contains(`bh-sb-${id}`));
    assert.equal(bg.querySelectorAll("[data-jam][aria-pressed=true]").length,1);
  }

  standbyMod.tutupStandBy();
});

await uji('6. Ekspor & Impor Setup Tema (.hara-home.json) + jaga media lokal + validasi ketat', () => {
  localStorage.clear();
  temaMod.ubahTemaBeranda(t => {
    t.atas.adaMedia = true;
    t.hero.font = 'serif';
    t.hero.jam = 'flip';
    t.kartu.rim = false;
    t.aksen.mode = 'kustom';
    t.aksen.warna = '#e08a58';
    return t;
  });

  const paket = temaMod.eksporSetupTemaBeranda({ nama: 'Setup Malamku' });
  assert.equal(paket.format, temaMod.FORMAT_SETUP_TEMA);
  assert.equal(paket.versi, temaMod.VERSI_SETUP_TEMA);
  assert.equal(paket.nama, 'Setup Malamku');
  assert.equal(paket.tema.atas.adaMedia, false, 'Ekspor harus portabel tanpa adaMedia sumber');
  assert.equal(paket.tema.hero.jam, 'flip');
  assert.equal(paket.tema.kartu.rim, false);

  // Perangkat tujuan punya gambar atas sendiri
  localStorage.clear();
  temaMod.ubahTemaBeranda(t => {
    t.atas.adaMedia = true;
    t.hero.jam = 'tipis';
    t.kartu.rim = true;
    return t;
  });

  const res = temaMod.imporSetupTemaBeranda(JSON.stringify(paket));
  assert.equal(res.ok, true);
  assert.equal(res.nama, 'Setup Malamku');
  assert.equal(res.tema.hero.jam, 'flip');
  assert.equal(res.tema.hero.font, 'serif');
  assert.equal(res.tema.kartu.rim, false);
  assert.equal(res.tema.aksen.warna, '#E08A58');
  assert.equal(res.tema.atas.adaMedia, true, 'Media lokal perangkat tujuan wajib dipertahankan');

  assert.equal(temaMod.imporSetupTemaBeranda('').ok, false);
  assert.equal(temaMod.imporSetupTemaBeranda('{rusak').ok, false);
  assert.equal(temaMod.imporSetupTemaBeranda(JSON.stringify({ format: 'lain', tema: {} })).ok, false);
});

await uji('7. Sheet Atur Beranda tab Gaya & Aksen memuat 8 tema, 6 pilihan jam, rim toggle, & ekspor/impor', () => {
  localStorage.clear();
  mountBeranda();
  aturMod.bukaAturBeranda({ tab: 'aksen' });
  const bg = document.querySelector('#bh-atur-bg');
  assert.ok(bg);

  assert.equal(bg.querySelectorAll('[data-bha-kurasi]').length, 8);
  assert.equal(bg.querySelectorAll('[data-bha-set="hero.jam"]').length, 6);
  assert.ok(bg.querySelector('[data-bha-chk="kartu.rim"]'));
  assert.ok(bg.querySelector('[data-bha="ekspor-setup"]'));
  assert.ok(bg.querySelector('[data-bha="impor-setup"]'));
  assert.ok(bg.querySelector('[data-bha-impor-setup]'));

  const rimChk = bg.querySelector('[data-bha-chk="kartu.rim"]');
  rimChk.checked = false;
  rimChk.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(temaMod.ambilTemaBeranda().kartu.rim, false);

  aturMod.tutupAturBeranda();
});

await uji('8. Paritas CSS & i18n EN/JA untuk Paket 5.5', () => {
  const css = readFileSync(resolve(ROOT, 'docs/styles/beranda.css'), 'utf8');
  assert.ok(css.includes('.bh-rim-on .bh-kartu'));
  assert.ok(css.includes('.bh-jam-analog'));
  assert.ok(css.includes('.bh-jam-flip'));
  assert.ok(css.includes('.bh-sb-bg.bh-sb-analog'));
  assert.ok(css.includes('.bh-sb-bg.bh-sb-flip'));

  const kunci = [
    'Nordic Frost', 'Autumn Tea', 'Obsidian Studio',
    'Cadangkan & bagikan setup (.hara-home.json)',
    'Ekspor Tema', 'Impor Tema',
    'Analog', 'Flip', 'Flip Clock',
    'Kilau Tepi Kaca (Liquid Glass Rim)',
    'Setup tema diekspor (.hara-home.json)',
    'Setup tema diterapkan',
  ];
  for (const k of kunci) {
    assert.ok(en[k], `Kunci EN hilang: ${k}`);
    assert.ok(ja[k], `Kunci JA hilang: ${k}`);
  }
});

berandaMod.berhentiBeranda?.();
console.log(`\nSemua ${lulus} uji Paket 5.5 Beranda LULUS.`);
