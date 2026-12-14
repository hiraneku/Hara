/**
 * Uji otomatis Fase A — Ruang Fokus Imersif
 * (Sinergi Top 3 Fokus × StandBy × Pomodoro × Ambience × Sinkronisasi 2-arah Catatan)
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
const { state } = await muat('docs/core/store.js');
const berandaMod = await muat('docs/home/beranda.js');
const fokusMod = await muat('docs/home/beranda-fokus.js');
const bentoMod = await muat('docs/home/beranda-bento.js');
const standbyMod = await muat('docs/home/beranda-standby.js');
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

console.log('Uji Fase A — Ruang Fokus Imersif:');

await uji('1. Tombol ▶ Fokus muncul di item Top 3 Fokus aktif & membuka Ruang Fokus Imersif', () => {
  localStorage.clear();
  state.notes = [{
    id: 'n-fok-1',
    title: 'Sprint Hara',
    updated: Date.now(),
    blocks: [{ id: 'b-todo-1', type: 'todo', content: 'Selesaikan desain kartu', meta: { checked: false } }],
  }];
  fokusMod.simpanSlotFokus(0, 'Selesaikan desain kartu', { noteId: 'n-fok-1', blockId: 'b-todo-1' });
  fokusMod.simpanSlotFokus(1, 'Tinjau catatan harian');
  mountBeranda();

  const btnPlay = document.querySelector('[data-f3="fokus-imersif"][data-idx="0"]');
  assert.ok(btnPlay, 'Tombol ▶ Fokus harus ada pada slot belum selesai');
  btnPlay.click();

  const bg = document.getElementById('bh-standby-bg');
  assert.ok(bg, 'Overlay Ruang Fokus harus terbuka');
  assert.ok(bg.classList.contains('bh-sb-focus-mode'), 'Kelas .bh-sb-focus-mode wajib aktif');
  assert.equal(bg.querySelector('#bh-sb-ft-txt')?.textContent, 'Selesaikan desain kartu');
  assert.equal(bentoMod.ambilStatusFokus().berjalan, true, 'Pomodoro otomatis mulai saat masuk Ruang Fokus');
});

await uji('2. Preset durasi, ganti target fokus, & chip Ambience bekerja di Ruang Fokus', () => {
  const bg = document.getElementById('bh-standby-bg');
  assert.ok(bg);

  // Preset 45m
  bg.querySelector('[data-sb="fok-preset"][data-menit="45"]')?.click();
  assert.equal(bentoMod.ambilStatusFokus().teks, '45:00');

  // Ganti ke fokus #2
  bg.querySelector('[data-sb="fok-ganti"]')?.click();
  assert.equal(bg.querySelector('#bh-sb-ft-txt')?.textContent, 'Tinjau catatan harian');

  // Kembali ke fokus #1
  bg.querySelector('[data-sb="fok-ganti"]')?.click();
  assert.equal(bg.querySelector('#bh-sb-ft-txt')?.textContent, 'Selesaikan desain kartu');

  assert.equal(bg.querySelectorAll('[data-sb="amb-pilih"]').length, 4);
});

await uji('3. Tuntaskan Fokus di Ruang Fokus menyinkronkan Top 3 Fokus & blok todo Catatan 2-arah', () => {
  const bg = document.getElementById('bh-standby-bg');
  assert.ok(bg);
  bg.querySelector('[data-sb="fok-tuntas"]')?.click();

  const slot = fokusMod.ambilSlotFokus();
  assert.equal(slot[0].selesai, true, 'Slot fokus #1 harus selesai');
  assert.equal(state.notes[0].blocks[0].meta.checked, true, 'Blok todo Catatan harus ikut tercentang');
  assert.ok(bg.querySelector('#bh-sb-ftarget')?.classList.contains('is-done'));

  standbyMod.tutupStandBy();
  bentoMod.resetFokus();
});

await uji('4. Paritas CSS & i18n EN/JA untuk Ruang Fokus Imersif', () => {
  const css = readFileSync(resolve(ROOT, 'docs/styles/beranda.css'), 'utf8');
  assert.ok(css.includes('.bh-sb-ftarget'));
  assert.ok(css.includes('.bh-f3-act.play'));
  for (const k of ['Masuk Ruang Fokus Imersif', 'Ruang Fokus Imersif', 'Ruang Fokus', 'Tuntaskan Fokus', 'Fokus Tuntas!']) {
    assert.ok(en[k], `EN hilang: ${k}`);
    assert.ok(ja[k], `JA hilang: ${k}`);
  }
});

berandaMod.berhentiBeranda?.();
console.log(`\nSemua ${lulus} uji Fase A (Ruang Fokus Imersif) LULUS.`);
