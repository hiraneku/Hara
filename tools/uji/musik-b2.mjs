/* Uji Bagian B Gelombang B-II (B6–B11):
   - B6: Visualizer (Bars/Wave/Radial, sensitivitas, jeda)
   - B7: Volume aplikasi, Stereo Balance (L/R), Mode audio mono
   - B8: Transisi Gapless
   - B9: Preset efek siap pakai, Reset per-efek, Master Bypass (A/B)
   - B10: EQ Auto-Preamp anti-clipping & Bandingkan A/B
   - B11: Fine-tuning Loop A–B (±0,5s) & Pin Penanda Posisi di Waveform
   - Parity i18n EN & JA untuk seluruh modul Musik */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const simpanSrc = fs.readFileSync(path.join(ROOT, 'docs/musik/simpan.js'), 'utf8');
const verMatch = simpanSrc.match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(new URL(`../../docs/${rel}${V}`, import.meta.url).href);

const htmlIndex = fs.readFileSync(path.join(ROOT, 'docs/index.html'), 'utf8')
  .replace(/<script[\s\S]*?<\/script>/gi, '');

const dom = new JSDOM(htmlIndex, { url: 'http://localhost/' });
global.window = dom.window;
global.document = dom.window.document;
global.localStorage = dom.window.localStorage;
global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.CustomEvent = dom.window.CustomEvent;
global.MouseEvent = dom.window.MouseEvent;
global.PointerEvent = dom.window.MouseEvent;
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
global.ResizeObserver = class { observe() {} disconnect() {} };
global.self = dom.window;
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true });
dom.window.scrollTo = () => {};

const router = await muat('core/router.js');
const L = await muat('musik/logika.js');
const setMod = await muat('musik/set.js');
const M = await muat('musik/mesin.js');
const S = await muat('musik/simpan.js');
const E = await muat('musik/eq.js');
const fxData = await muat('musik/efek-data.js');
const fxMod = await muat('musik/efek.js');
const visMod = await muat('musik/visual-layar.js');
const { musikModule } = await muat('musik/index.js');

musikModule.init();

const hasil = [];
async function uji(nama, fn) {
  try {
    await fn();
    hasil.push({ nama, ok: true });
    console.log(`  ✓ ${nama}`);
  } catch (err) {
    hasil.push({ nama, ok: false, err });
    console.error(`  ✗ ${nama}:`, err?.stack || err);
  }
}

console.log('Uji Musik Bagian B Gelombang B-II (B6–B11):');

await uji('B6: Visualizer aktif di menu Efek & mendukung mode Bars/Wave/Radial + jeda', async () => {
  router.go('musik-efek');
  const btnVis = document.querySelector('[data-efek="visual"]');
  assert.ok(btnVis, 'tombol Visualizer harus ada di menu Efek');
  assert.equal(btnVis.disabled, false, 'tombol Visualizer tidak boleh disabled');

  btnVis.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(router.cur, 'musik-visual', 'harus membuka view musik-visual');
  assert.ok(document.querySelector('[data-vis-kanvas]'), 'kanvas visualizer harus tampil');
  assert.equal(visMod.visualModeAktif(), 'bars');

  document.querySelector('[data-vis="mode"][data-nilai="wave"]').click();
  assert.equal(visMod.visualModeAktif(), 'wave');
  document.querySelector('[data-vis="mode"][data-nilai="radial"]').click();
  assert.equal(visMod.visualModeAktif(), 'radial');

  const btnJeda = document.querySelector('[data-vis="jeda"]');
  assert.equal(btnJeda.getAttribute('aria-pressed'), 'false');
  btnJeda.click();
  assert.equal(document.querySelector('[data-vis="jeda"]').getAttribute('aria-pressed'), 'true');
});

await uji('B7 & B8: Normalisasi & UI Volume App, Stereo Balance, Mono Audio, dan Gapless', () => {
  const norm = L.normalisasiSet({ volumeApp: 140, balance: -250, audioMono: true, gapless: false });
  assert.equal(norm.volumeApp, 100);
  assert.equal(norm.balance, -100);
  assert.equal(norm.audioMono, true);
  assert.equal(norm.gapless, false);

  router.go('musik-set');
  assert.equal(document.querySelectorAll('.mus-set-kartu').length, 4, 'tetap 4 kartu pengaturan');

  const volEl = document.querySelector('[data-set-input="volume-app"]');
  const balEl = document.querySelector('[data-set-input="balance"]');
  const monoBtn = document.querySelector('[data-set="audio-mono"]');
  const gapBtn = document.querySelector('[data-set="gapless"]');
  assert.ok(volEl && balEl && monoBtn && gapBtn, 'semua kontrol B7 & B8 harus ada di Pengaturan Musik');

  volEl.value = '65';
  volEl.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(setMod.ambilSet().volumeApp, 65);
  assert.equal(M.infoKeluaranAudio().volumeApp, 65);

  const balEl2 = document.querySelector('[data-set-input="balance"]');
  balEl2.value = '-40';
  balEl2.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(setMod.ambilSet().balance, -40);
  assert.equal(M.infoKeluaranAudio().balance, -40);

  document.querySelector('[data-set="audio-mono"]').click();
  assert.equal(setMod.ambilSet().audioMono, true);
  assert.equal(M.infoKeluaranAudio().audioMono, true);

  document.querySelector('[data-set="gapless"]').click();
  assert.equal(setMod.ambilSet().gapless, true);
});

await uji('B9: Preset efek siap pakai, reset per-efek, dan Master Bypass A/B', () => {
  const konser = fxData.terapkanPresetEfekPure('konser');
  assert.equal(konser.reverb.aktif, true);
  assert.equal(konser.lebar.aktif, true);
  assert.equal(konser.echo.aktif, false);

  const setelahReset = fxData.resetSatuEfekPure(konser, 'reverb');
  assert.equal(setelahReset.reverb.aktif, true, 'reset per-efek mempertahankan status aktif efek');
  assert.equal(setelahReset.reverb.p.wet, fxData.efekAwal().reverb.p.wet, 'parameter efek kembali ke default');
  assert.equal(setelahReset.lebar.p.lebar, konser.lebar.p.lebar, 'efek lain tidak tersentuh');

  router.go('musik-effect');
  assert.ok(document.querySelector('[data-fx-preset="konser"]'), 'preset konser harus tampil');
  document.querySelector('[data-fx-preset="konser"]').click();
  assert.equal(fxMod.ambilEfek().reverb.aktif, true);

  document.querySelector('[data-fx="bypass"]').click();
  assert.equal(fxMod.ambilBypassEfek(), true, 'master bypass harus aktif');
  document.querySelector('[data-fx="bypass"]').click();
  assert.equal(fxMod.ambilBypassEfek(), false, 'master bypass kembali nonaktif');

  document.querySelector('[data-fx="buka"][data-id="reverb"]').click();
  const btnResetSatu = document.querySelector('[data-fx="reset-satu"][data-id="reverb"]');
  assert.ok(btnResetSatu, 'tombol reset per-efek harus tampil saat panel efek dibuka');
  btnResetSatu.click();
  assert.equal(fxMod.ambilEfek().reverb.p.wet, fxData.efekAwal().reverb.p.wet);
});

await uji('B10: EQ Auto-Preamp anti-clipping & Bandingkan A/B', () => {
  assert.equal(L.hitungPreampOtomatis([0, 6, 3.5, -4, 0, 0, 0, 0, 0, 0]), -6);
  assert.equal(L.hitungPreampOtomatis([-5, -2, 0, 0, 0, 0, 0, 0, 0, 0]), 0);

  router.go('musik-eq');
  document.querySelector('[data-eq="preset"][data-nilai="bass"]').click();
  document.querySelector('[data-eq="auto-preamp"]').click();
  const eq1 = E.ambilEq();
  assert.equal(eq1.autoPreamp, true);
  assert.equal(eq1.preamp, L.hitungPreampOtomatis(eq1.gain), 'preamp otomatis mengikuti puncak positif tertinggi');
  assert.equal(document.querySelector('[data-eq="preamp"]').disabled, true, 'slider preamp manual dinonaktifkan saat auto-preamp');

  document.querySelector('[data-eq="bypass"]').click();
  assert.equal(E.ambilEq().bypass, true, 'bypass A/B EQ harus aktif');
  assert.deepEqual(E.ambilEq().gain, eq1.gain, 'kurva EQ tetap terjaga saat bypass');
});

await uji('B11: Fine-tuning Loop A–B (±0,5s) & Pin Penanda Posisi di Waveform', () => {
  const geserA = L.geserLoop({ a: 10, b: 20, aktif: true }, 'a', -0.5, 120);
  assert.equal(geserA.a, 9.5);
  assert.equal(geserA.b, 20);
  const geserB = L.geserLoop({ a: 10, b: 20, aktif: true }, 'b', 0.5, 120);
  assert.equal(geserB.b, 20.5);

  S.sinkronkanLaguPerangkat([{ id: 'b11', uri: 'content://media/external/audio/media/b11', title: 'Lagu Uji B11', duration: 180000, location: 'Music', size: 2048 }]);
  const id = 'android-audio:b11';
  S.perbaruiLagu(id, { penandaPosisi: [{ detik: 30, nama: 'Reff 1' }, { detik: 90, nama: 'Solo' }] });
  S.tandaiTerakhir(id);
  router.go('musik');

  const pins = document.querySelectorAll('.mus-pin-markah');
  assert.equal(pins.length, 2, '2 pin penanda posisi harus tampil di atas waveform');
  assert.equal(pins[0].dataset.waktu, '30');
  assert.equal(pins[1].dataset.waktu, '90');

  const btnGeser = document.querySelectorAll('[data-mus="loop-geser"]');
  assert.equal(btnGeser.length, 4, '4 tombol geser halus A/B (±0.5s) harus tersedia');
});

await uji('i18n: 0 string Musik yang belum diterjemahkan ke EN & JA', () => {
  const en = fs.readFileSync(path.join(ROOT, 'docs/core/bahasa-en.js'), 'utf8');
  const ja = fs.readFileSync(path.join(ROOT, 'docs/core/bahasa-ja.js'), 'utf8');
  const keys = new Set([
    'Spektrum Bar', 'Gelombang', 'Cincin Radial', 'Mati semua', 'Aula konser',
    'Studio lebar', 'Lo-Fi hangat', 'Ruang 3D', 'Bypass aktif (Asli)', 'Bandingkan A/B',
    'Lanjutkan visual', 'Jeda visual',
  ]);
  for (const f of fs.readdirSync(path.join(ROOT, 'docs/musik')).filter(x => x.endsWith('.js'))) {
    const s = fs.readFileSync(path.join(ROOT, 'docs/musik', f), 'utf8');
    for (const m of s.matchAll(/\btr\('([^']+)'\)/g)) keys.add(m[1]);
    for (const m of s.matchAll(/\btr\("([^"]+)"\)/g)) keys.add(m[1]);
  }
  const missEn = [...keys].filter(k => !en.includes(JSON.stringify(k) + ':') && !en.includes(`'${k}':`));
  const missJa = [...keys].filter(k => !ja.includes(JSON.stringify(k) + ':') && !ja.includes(`'${k}':`));
  assert.deepEqual(missEn, [], `EN kurang: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `JA kurang: ${missJa.join(', ')}`);
});

const gagal = hasil.filter(x => !x.ok).length;
console.log(`\nHasil: ${hasil.length - gagal}/${hasil.length} lulus.`);
process.exit(gagal ? 1 : 0);
