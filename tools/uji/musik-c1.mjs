/* Uji Bagian C Gelombang C-I (C1–C5):
   - C1: Touch Drag-to-Reorder nyata (Pointer Events) pada Antrean & Playlist
   - C2: Gestur Swipe Sampul Pemutar & Mini-Player
   - C3: Akses Cepat Sleep Timer di Pemutar Utama
   - C4: Cache Waveform Persisten (Instan 0 ms)
   - C5: Offset Sinkronisasi Lirik LRC (±0,2s) per Lagu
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
global.PointerEvent = class PointerEvent extends dom.window.MouseEvent {
  constructor(type, opts = {}) {
    super(type, opts);
    this.pointerId = opts.pointerId ?? 1;
  }
};
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
global.ResizeObserver = class { observe() {} disconnect() {} };
global.self = dom.window;
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true });
dom.window.scrollTo = () => {};

const router = await muat('core/router.js');
const L = await muat('musik/logika.js');
const S = await muat('musik/simpan.js');
const A = await muat('musik/aksi.js');
const D = await muat('musik/daftar.js');
const T = await muat('musik/tidur.js');
const mini = await muat('musik/mini-player.js');
const { musikModule, pramuatSubLayarMusik } = await muat('musik/index.js');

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
  { id: 'c1', uri: 'content://media/external/audio/media/c1', title: 'Track Alpha', artist: 'Band A', duration: 150000, location: 'Music', size: 1024 },
  { id: 'c2', uri: 'content://media/external/audio/media/c2', title: 'Track Beta', artist: 'Band B', duration: 190000, location: 'Music', size: 2048 },
  { id: 'c3', uri: 'content://media/external/audio/media/c3', title: 'Track Gamma', artist: 'Band C', duration: 210000, location: 'Music', size: 3072 },
]);
const id1 = 'android-audio:c1', id2 = 'android-audio:c2', id3 = 'android-audio:c3';

function pasangRectBaris(selector) {
  document.querySelectorAll(selector).forEach((el, i) => {
    el.getBoundingClientRect = () => ({ top: i * 60, bottom: (i + 1) * 60, height: 60, left: 0, right: 320, width: 320 });
  });
}

console.log('Uji Musik Bagian C Gelombang C-I (C1–C5):');

await uji('C1: Touch Drag-to-Reorder (Pointer Events) pada Antrean & Detail Daftar Putar', async () => {
  A.kosongkanAntrean();
  A.toggleAntrean(id1);
  A.toggleAntrean(id2);
  A.toggleAntrean(id3);

  await pramuatSubLayarMusik('musik-antrean');
  router.go('musik-antrean');
  pasangRectBaris('[data-antri-baris]');

  const handle0 = document.querySelector('[data-antri-baris="0"] .mus-drag-handle');
  assert.ok(handle0, 'pegangan seret harus ada di Antrean');
  handle0.dispatchEvent(new global.PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientY: 20, pointerId: 7 }));
  document.dispatchEvent(new global.PointerEvent('pointermove', { bubbles: true, cancelable: true, clientY: 150, pointerId: 7 }));
  document.dispatchEvent(new global.PointerEvent('pointerup', { bubbles: true, clientY: 150, pointerId: 7 }));
  assert.deepEqual(A.antreanLagu(), [id2, id3, id1], 'pointer drag memindahkan baris 0 ke posisi 2 di Antrean');

  const dlId = D.buatDaftar('Playlist Touch');
  D.tambahLagu(dlId, id1);
  D.tambahLagu(dlId, id2);
  D.tambahLagu(dlId, id3);
  router.go('musik-daftar');
  document.querySelector(`[data-dl="buka"][data-id="${dlId}"]`).click();
  pasangRectBaris('[data-dl-baris]');

  const handleDl2 = document.querySelector('[data-dl-baris="2"] .mus-drag-handle');
  assert.ok(handleDl2, 'pegangan seret harus ada di Detail Daftar Putar');
  handleDl2.dispatchEvent(new global.PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientY: 145, pointerId: 9 }));
  document.dispatchEvent(new global.PointerEvent('pointermove', { bubbles: true, cancelable: true, clientY: 15, pointerId: 9 }));
  document.dispatchEvent(new global.PointerEvent('pointerup', { bubbles: true, clientY: 15, pointerId: 9 }));
  assert.deepEqual(D.daftarById(dlId).lagu, [id3, id1, id2], 'pointer drag memindahkan baris 2 ke posisi 0 di Playlist');
});

await uji('C2: Gestur Swipe Sampul Pemutar & Swipe-down Tutup Mini-Player', () => {
  S.tandaiTerakhir(id1);
  router.go('musik');
  const art = document.querySelector('.mus-sampul-besar');
  assert.ok(art, 'sampul besar harus tampil');
  art.dispatchEvent(new global.PointerEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 100, pointerId: 2 }));
  document.dispatchEvent(new global.PointerEvent('pointermove', { bubbles: true, clientX: 130, clientY: 104, pointerId: 2 }));
  assert.equal(art.classList.contains('mus-sampul-seret'), true, 'kelas mus-sampul-seret aktif selama diseret');
  document.dispatchEvent(new global.PointerEvent('pointerup', { bubbles: true, clientX: 120, clientY: 104, pointerId: 2 }));
  assert.equal(art.classList.contains('mus-sampul-seret'), false, 'kelas mus-sampul-seret dibersihkan setelah dilepas');

  /* Uji swipe-down pada Mini-Player menutup mini-player */
  const box = document.getElementById('mus-mini');
  assert.ok(box, 'elemen mus-mini harus ada');
  box.hidden = false;
  box.innerHTML = '<div class="mus-mini-dalam"><button class="mus-mini-buka" data-mini="buka">Lagu</button></div>';
  const buka = box.querySelector('.mus-mini-buka');
  buka.dispatchEvent(new global.PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 500, pointerId: 4 }));
  document.dispatchEvent(new global.PointerEvent('pointermove', { bubbles: true, clientX: 102, clientY: 560, pointerId: 4 }));
  document.dispatchEvent(new global.PointerEvent('pointerup', { bubbles: true, clientX: 102, clientY: 560, pointerId: 4 }));
  assert.equal(mini.miniPlayerAktif(), false, 'swipe ke bawah menutup Mini-Player');
});

await uji('C3: Akses Cepat Sleep Timer di Pemutar Utama (mulai, hitung mundur, batalkan)', () => {
  T.batalTidur();
  router.go('musik');
  document.querySelector('[data-mus="tidur-panel"]').click();
  assert.ok(document.querySelector('[data-mus-tidur-panel]'), 'panel sleep timer cepat harus terbuka');

  document.querySelector('[data-mus="tidur-set"][data-menit="15"]').click();
  assert.equal(T.tidurInfo().aktif, true);
  assert.equal(T.tidurInfo().mode, 'waktu');
  const lbl = document.querySelector('[data-mus-out="tidurLabel"]');
  assert.ok(lbl && !lbl.hidden && lbl.textContent.includes(':'), 'label hitung mundur harus tampil');

  document.querySelector('[data-mus="tidur-panel"]').click();
  document.querySelector('[data-mus="tidur-batal"]').click();
  assert.equal(T.tidurInfo().aktif, false, 'sleep timer harus berhenti saat dibatalkan');
});

await uji('C4: Cache Waveform Persisten (kompresi base64 & pemulihan instan)', () => {
  const puncak = new Float32Array(160);
  for (let i = 0; i < 160; i++) puncak[i] = i / 159;
  const b64 = L.kompresGelombang(puncak);
  assert.ok(b64.length > 0 && b64.length < 300, 'representasi base64 160 bin harus ringkas (<300 byte)');
  const balik = L.dekompresGelombang(b64);
  assert.equal(balik.length, 160);
  assert.ok(Math.abs(balik[0] - 0) < 0.01 && Math.abs(balik[159] - 1) < 0.01 && Math.abs(balik[80] - 80 / 159) < 0.01);

  assert.equal(S.simpanGelombang(id1, puncak), true);
  const dariCache = S.ambilGelombang(id1);
  assert.equal(dariCache.length, 160);
  assert.ok(localStorage.getItem('hara.v1.musik.gelombang')?.includes(id1));
});

await uji('C5: Offset Sinkronisasi Lirik LRC (±0,2s) per Lagu', () => {
  assert.equal(L.klampOffsetLirik(99), 15);
  assert.equal(L.klampOffsetLirik(-99), -15);
  assert.equal(L.klampOffsetLirik(0.6000001), 0.6);

  S.perbaruiLagu(id1, { lirikLrc: '[00:05.00] Baris satu\n[00:10.00] Baris dua', lirikOffset: 0 });
  S.tandaiTerakhir(id1);
  router.go('musik');

  const btnPlus = document.querySelector('[data-mus="lirik-offset"][data-delta="0.2"]');
  assert.ok(btnPlus, 'tombol +0.2s offset LRC harus tampil saat ada lirik LRC');
  btnPlus.click();
  document.querySelector('[data-mus="lirik-offset"][data-delta="0.2"]').click();
  document.querySelector('[data-mus="lirik-offset"][data-delta="0.2"]').click();
  assert.equal(S.laguById(id1).lirikOffset, 0.6);
  assert.equal(document.querySelector('[data-mus-out="lirikOffset"]')?.textContent, '+0.6s');

  document.querySelector('[data-mus="lirik-offset"][data-delta="0"]').click();
  assert.equal(S.laguById(id1).lirikOffset, 0);
  assert.equal(document.querySelector('[data-mus-out="lirikOffset"]')?.textContent, '0.0s');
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
