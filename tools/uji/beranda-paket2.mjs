/**
 * Uji otomatis Beranda Paket 2:
 *   1. Kartu Musik "Living Aura" (hue aura, 4-bar equalizer, edge progress bar, tombol Prev/Play/Next)
 *   2. Pembaruan in-place segarkanKartuMusik({ gantiLagu: true }) saat berganti lagu
 *   3. Chip Suara Ambience di Kartu Pomodoro Bento (Hujan / Kafe / Fokus) terhubung 2-arah ke ambience.js
 *   4. Audit CSS anti-lag Paket 2 (equalizer GPU-only & berhenti di Mode Ringan / Reduce Motion)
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

/* Mock Web Audio API ultra-ringan untuk menguji integrasi nyata ambience.js di JSDOM */
class FakeAudioContext {
  constructor() { this.sampleRate = 44100; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
  createGain() {
    return {
      gain: { setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {},
    };
  }
  createBuffer(_ch, len) { return { len, copyToChannel() {} }; }
  createBufferSource() { return { buffer: null, loop: false, connect() {}, start() {}, stop() {} }; }
}
dom.window.AudioContext = FakeAudioContext;
globalThis.AudioContext = FakeAudioContext;

// Siapkan 2 lagu contoh di localStorage Musik sebelum memuat modul simpan.js
localStorage.setItem('hara.v1.musik', JSON.stringify({
  lagu: [
    { id: 'lagu-1', nama: 'Midnight Lo-Fi', durasi: 210, tipe: 'audio/mpeg', ukuran: 1024, ditambah: 1000, sampulAda: false },
    { id: 'lagu-2', nama: 'Kyoto Rain', durasi: 185, tipe: 'audio/mpeg', ukuran: 1024, ditambah: 2000, sampulAda: false },
  ],
  terakhirId: 'lagu-1',
}));

const verMatch = baca('docs/home/beranda.js').match(/\?v=(\d+)/);
const qs = verMatch ? `?v=${verMatch[1]}` : '';
const muatV = rel => import(pathToFileURL(resolve(ROOT, rel)).href + qs);

const { registerViews, go } = await muatV('docs/core/router.js');
const simpanMusik = await muatV('docs/musik/simpan.js');
const kartuMod = await muatV('docs/musik/kartu.js');
const ambMod = await muatV('docs/notes/ambience.js');
const berandaMod = await muat('docs/home/beranda.js');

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

await tes('1. Kartu Musik "Living Aura" merender hue, 4-bar equalizer, edge progress bar & kontrol Prev/Play/Next', () => {
  const mk = document.querySelector('.mk.mk-aura[data-mk-id="lagu-1"]');
  assert.ok(mk, 'Kartu musik Living Aura tampil');
  assert.match(mk.getAttribute('style') || '', /--mk-hue:\d+/, 'Variabel --mk-hue terpasang');
  assert.equal(mk.querySelectorAll('.mk-eq i').length, 4, 'Mini visualizer memiliki 4 bar');
  assert.ok(mk.querySelector('.mk-edge .mk-edge-isi[data-mk="bar"]'), 'Garis progres tepi bawah tersedia');
  assert.ok(mk.querySelector('[data-bh="musik-prev"]'), 'Tombol Prev tersedia');
  assert.ok(mk.querySelector('[data-bh="musik-putar"]'), 'Tombol Play/Pause tersedia');
  assert.ok(mk.querySelector('[data-bh="musik-next"]'), 'Tombol Next tersedia');
  assert.equal(mk.querySelector('[data-mk="judul"]')?.textContent, 'Midnight Lo-Fi');
});

await tes('2. segarkanKartuMusik({ gantiLagu: true }) memperbarui lagu secara in-place tanpa rebuild Beranda', () => {
  const mkSebelum = document.querySelector('.mk[data-mk-id]');
  simpanMusik.tandaiTerakhir('lagu-2');
  kartuMod.segarkanKartuMusik({ gantiLagu: true });
  const mkSesudah = document.querySelector('.mk[data-mk-id]');
  assert.equal(mkSesudah, mkSebelum, 'Elemen kartu tetap sama (in-place update, bebas kedip)');
  assert.equal(mkSesudah.dataset.mkId, 'lagu-2');
  assert.equal(mkSesudah.querySelector('[data-mk="judul"]')?.textContent, 'Kyoto Rain');
  assert.equal(mkSesudah.querySelector('[data-mk="dur"]')?.textContent, '3:05');
});

await tes('3. Chip Ambience di Kartu Pomodoro (Hujan / Kafe / Fokus) tersinkron 2-arah ke ambience.js', async () => {
  const wrap = document.getElementById('bh-bn-amb');
  assert.ok(wrap, 'Baris chip Ambience tampil di kartu Pomodoro');
  assert.equal(wrap.querySelectorAll('[data-bn-amb]').length, 3, 'Ada 3 chip suara fokus');
  assert.ok(wrap.querySelector('[data-bn="amb-atur"]'), 'Tombol setelan suara latar tersedia');

  // Klik Hujan (cokelat) -> putar
  wrap.querySelector('[data-bn-amb="cokelat"]')?.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(ambMod.ambienceKeadaan().status, 'putar');
  assert.equal(ambMod.ambienceKeadaan().suara, 'cokelat');
  assert.ok(wrap.querySelector('[data-bn-amb="cokelat"]').classList.contains('on'));

  // Klik Kafe (merah-muda) -> pindah suara tanpa berhenti
  wrap.querySelector('[data-bn-amb="merah-muda"]')?.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(ambMod.ambienceKeadaan().status, 'putar');
  assert.equal(ambMod.ambienceKeadaan().suara, 'merah-muda');
  assert.ok(wrap.querySelector('[data-bn-amb="merah-muda"]').classList.contains('on'));
  assert.ok(!wrap.querySelector('[data-bn-amb="cokelat"]').classList.contains('on'));

  // Klik Kafe lagi -> berhenti
  wrap.querySelector('[data-bn-amb="merah-muda"]')?.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(ambMod.ambienceKeadaan().status, 'henti');
  assert.ok(!wrap.classList.contains('aktif'));
  assert.equal(wrap.querySelectorAll('[data-bn-amb].on').length, 0);
});

await tes('4. Audit CSS anti-lag Paket 2 (equalizer GPU-only & berhenti di Mode Ringan / Reduce Motion)', () => {
  const css = baca('docs/styles/beranda.css');
  assert.match(css, /@keyframes\s+mk-eq-dance[\s\S]*?scaleY/, 'Equalizer menggunakan transform: scaleY (GPU-only)');
  assert.match(css, /\.beranda\.bh-gerak-hemat\s+\.mk\.mk-main\s+\.mk-eq\s+i/, 'Equalizer nonaktif di Mode Ringan');
});

console.log(`\nHasil uji Beranda Paket 2 (Living Aura & Ambience): ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
