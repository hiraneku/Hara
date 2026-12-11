/* Uji Bagian C Gelombang C-II (C6–C9):
   - C6: Simpan banyak segmen Loop A–B bernama per lagu
   - C7: Speed Trainer bertahap pada Loop A–B
   - C8: Mode Layar Penuh Lirik / Fokus + Screen Wake Lock
   - C9: Integrasi 2-Arah Catatan → Musik (tautan momen lolos sanitasi & buka Musik di detik target)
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
global.KeyboardEvent = dom.window.KeyboardEvent;
global.PointerEvent = dom.window.MouseEvent;
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
global.ResizeObserver = class { observe() {} disconnect() {} };
global.self = dom.window;

let wakeCount = 0;
let wakeReleased = 0;
Object.defineProperty(dom.window.navigator, 'wakeLock', {
  value: {
    async request(type) {
      assert.equal(type, 'screen');
      wakeCount++;
      return {
        addEventListener() {},
        async release() { wakeReleased++; },
      };
    },
  },
  configurable: true,
});
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true });
dom.window.scrollTo = () => {};

const router = await muat('core/router.js');
const L = await muat('musik/logika.js');
const S = await muat('musik/simpan.js');
const M = await muat('musik/mesin.js');
const lp = await muat('musik/lirik-penuh.js');
const momen = await muat('musik/momen-catatan.js');
const htmlAman = await muat('notes/html-aman.js');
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

S.sinkronkanLaguPerangkat([
  { id: 'p1', uri: 'content://media/external/audio/media/p1', title: 'Latihan Gitar', artist: 'Duo Akustik', duration: 200000, location: 'Music', size: 1024 },
  { id: 'p2', uri: 'content://media/external/audio/media/p2', title: 'Etude Piano', artist: 'Soloist', duration: 180000, location: 'Music', size: 2048 },
]);
const id1 = 'android-audio:p1';
const id2 = 'android-audio:p2';

console.log('Uji Musik Bagian C Gelombang C-II (C6–C9):');

await uji('C6: Simpan, muat, & hapus banyak segmen Loop A–B bernama per lagu', () => {
  assert.equal(L.buatSegmenLoop({ a: 10, b: 10.2, durasi: 200 }), null, 'rentang <0.5s harus ditolak');
  const sValid = L.buatSegmenLoop({ nama: 'Solo 1', a: 30, b: 60, tempo: 0.8, pitch: -1, durasi: 200 });
  assert.equal(sValid.nama, 'Solo 1');
  assert.equal(sValid.tempo, 0.8);
  assert.equal(sValid.pitch, -1);

  S.simpanAtur(id1, { tempo: 0.75, pitch: 0.5, loop: { a: 20, b: 50, aktif: true }, posisi: 25 });
  S.tandaiTerakhir(id1);
  router.go('musik');

  const btnSimpan = document.querySelector('[data-mus="loop-simpan"]');
  assert.ok(btnSimpan && !btnSimpan.disabled, 'tombol Simpan segmen harus aktif saat A & B terpasang');
  btnSimpan.click();

  const tersimpan = S.laguById(id1).segmenLoop;
  assert.equal(tersimpan.length, 1);
  assert.equal(tersimpan[0].a, 20);
  assert.equal(tersimpan[0].b, 50);
  assert.equal(tersimpan[0].tempo, 0.75);

  const btnMuat = document.querySelector(`[data-mus="segmen-muat"][data-segmen-id="${tersimpan[0].id}"]`);
  assert.ok(btnMuat, 'segmen tersimpan harus tampil di daftar Segmen latihan A–B');
  S.simpanAtur(id1, { tempo: 1, pitch: 0, loop: { a: null, b: null, aktif: false }, posisi: 0 });
  btnMuat.click();
  const aturBaru = S.aturLagu(id1);
  assert.equal(aturBaru.tempo, 0.75);
  assert.equal(aturBaru.loop.a, 20);
  assert.equal(aturBaru.loop.b, 50);
  assert.equal(aturBaru.posisi, 20);

  document.querySelector(`[data-mus="segmen-hapus"][data-segmen-id="${tersimpan[0].id}"]`).click();
  assert.equal(S.laguById(id1).segmenLoop.length, 0);
});

await uji('C7: Speed Trainer bertahap pada Loop A–B (logika murni, mesin, & UI)', () => {
  let st = L.normalisasiSpeedTrainer({ aktif: true, mulai: 0.75, target: 0.85, langkah: 0.05, setiapPutaran: 2 });
  let tempo = 0.75;
  let r1 = L.langkahSpeedTrainer(st, tempo);
  assert.equal(r1.naik, false); assert.equal(r1.tempoBaru, 0.75); st = r1.trainer; tempo = r1.tempoBaru;
  let r2 = L.langkahSpeedTrainer(st, tempo);
  assert.equal(r2.naik, true); assert.equal(r2.tempoBaru, 0.8); st = r2.trainer; tempo = r2.tempoBaru;
  let r3 = L.langkahSpeedTrainer(st, tempo);
  assert.equal(r3.naik, false); assert.equal(r3.tempoBaru, 0.8); st = r3.trainer; tempo = r3.tempoBaru;
  let r4 = L.langkahSpeedTrainer(st, tempo);
  assert.equal(r4.naik, true); assert.equal(r4.tempoBaru, 0.85); assert.equal(r4.selesai, true);

  M.aturSpeedTrainer({ aktif: false });
  M.aturSpeedTrainer({ aktif: true, mulai: 0.8, target: 0.9, langkah: 0.05, setiapPutaran: 1 });
  assert.equal(M.keadaan().tempo, 0.8);
  M.terapkanLangkahSpeedTrainer();
  assert.equal(M.keadaan().tempo, 0.85);
  M.terapkanLangkahSpeedTrainer();
  assert.equal(M.keadaan().tempo, 0.9);

  router.go('musik');
  const sw = document.querySelector('[data-mus="trainer-toggle"]');
  assert.ok(sw, 'saklar Speed Trainer harus tampil di kartu Tempo');
  sw.click();
  assert.equal(M.infoSpeedTrainer().aktif, false);
});

await uji('C8: Mode Layar Penuh Lirik / Fokus + Screen Wake Lock (request & release)', async () => {
  S.perbaruiLagu(id1, { lirikLrc: '[00:05.00] Baris pembuka\n[00:12.00] Baris reff', lirikOffset: 0 });
  S.tandaiTerakhir(id1);
  router.go('musik');

  const btnPenuh = document.querySelector('[data-mus="lirik-penuh"]');
  assert.ok(btnPenuh, 'tombol Layar penuh harus tampil saat lirik ada');
  await lp.bukaLirikPenuh();

  assert.equal(lp.lirikPenuhTerbuka(), true);
  assert.equal(lp.wakeLockAktif(), true);
  assert.equal(wakeCount, 1);
  assert.equal(document.querySelectorAll('.mus-lp-baris').length, 2);

  document.querySelector('[data-lp="offset"][data-delta="0.2"]').click();
  assert.equal(S.laguById(id1).lirikOffset, 0.2);

  document.dispatchEvent(new global.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await new Promise(r => setTimeout(r, 10));
  assert.equal(lp.lirikPenuhTerbuka(), false);
  assert.equal(wakeReleased, 1, 'Wake Lock harus dilepas saat layar penuh ditutup');
});

await uji('C9: Integrasi 2-Arah Catatan → Musik (tautan momen aman & klik buka Musik di detik target)', async () => {
  const html = momen.buatHtmlMomenLagu(S.laguById(id2), 77.5);
  const bersih = htmlAman.bersihkanHtmlBlok(html);
  assert.ok(bersih.includes('data-musik-id="android-audio:p2"'), 'data-musik-id harus lolos sanitasi HTML');
  assert.ok(bersih.includes('data-musik-detik="77.5"'), 'data-musik-detik harus lolos sanitasi HTML');
  assert.ok(bersih.includes('href="#musik-momen"'), 'href=#musik-momen harus lolos sanitasi HTML');

  /* Render tautan di DOM seolah berada di dalam editor Catatan saat berada di layar selain musik */
  router.go('home');
  const wadah = document.createElement('div');
  wadah.innerHTML = bersih;
  document.body.appendChild(wadah);

  wadah.querySelector('.mus-momen-tautan').click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(router.cur, 'musik', 'klik tautan momen di Catatan harus membuka layar Musik');
  assert.equal(S.terakhirId(), id2, 'lagu target harus terpilih');
  assert.equal(S.aturLagu(id2).posisi, 77.5, 'posisi lagu harus melompat ke detik momen');
  wadah.remove();
});

await uji('i18n: 0 string Musik yang belum diterjemahkan ke EN & JA', () => {
  const en = fs.readFileSync(path.join(ROOT, 'docs/core/bahasa-en.js'), 'utf8');
  const ja = fs.readFileSync(path.join(ROOT, 'docs/core/bahasa-ja.js'), 'utf8');
  const keys = new Set();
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
