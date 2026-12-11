/* Uji Bagian B Gelombang B-III (B12, B14, B15, B16):
   - B12: Putar Berikutnya (Play Next) & Drag-to-Reorder Antrean & Playlist
   - B14: Statistik Mendengarkan (Top Lagu, Total Durasi, Hapus 1 entri)
   - B15: Code-Splitting / Lazy-Load Sub-Layar Sekunder Musik
   - B16: Integrasi Musik ↔ Catatan ("Catat Momen Ini")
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
const store = await muat('core/store.js');
const L = await muat('musik/logika.js');
const S = await muat('musik/simpan.js');
const A = await muat('musik/aksi.js');
const D = await muat('musik/daftar.js');
const R = await muat('musik/riwayat.js');
const { musikModule, statusSubLayarMusik, pramuatSubLayarMusik } = await muat('musik/index.js');
const { catatMomenLagu } = await muat('musik/momen-catatan.js');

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

const tunggu = (ms = 25) => new Promise(r => setTimeout(r, ms));

/* Siapkan 3 lagu perangkat untuk pengujian B12–B16. */
S.sinkronkanLaguPerangkat([
  { id: '1', uri: 'content://media/external/audio/media/1', title: 'Lagu Satu', artist: 'Artis A', duration: 120000, location: 'Music', size: 1024 },
  { id: '2', uri: 'content://media/external/audio/media/2', title: 'Lagu Dua', artist: 'Artis B', duration: 185000, location: 'Music', size: 2048 },
  { id: '3', uri: 'content://media/external/audio/media/3', title: 'Lagu Tiga', artist: 'Artis C', duration: 240000, location: 'Music', size: 3072 },
]);
const id1 = 'android-audio:1', id2 = 'android-audio:2', id3 = 'android-audio:3';

console.log('Uji Musik Bagian B Gelombang B-III (B12, B14, B15, B16):');

await uji('B15: Sub-layar sekunder lazy-loaded (0 dimuat saat cold start, dimuat on-demand saat dibuka)', async () => {
  const awal = statusSubLayarMusik();
  assert.equal(awal['musik-visual'], false);
  assert.equal(awal['musik-antrean'], false);
  assert.equal(awal['musik-pintar'], false);
  assert.equal(awal['musik-riwayat'], false);

  router.go('musik-pintar');
  await tunggu();
  assert.equal(statusSubLayarMusik()['musik-pintar'], true, 'musik-pintar harus dimuat setelah dibuka');
  assert.ok(document.querySelector('[data-pintar-root]'), 'konten musik-pintar harus terender');
  assert.equal(statusSubLayarMusik()['musik-visual'], false, 'sub-layar lain tetap belum dimuat');
});

await uji('B12: Putar Berikutnya (Play Next) & Drag-to-Reorder pada Antrean dan Playlist', async () => {
  A.kosongkanAntrean();
  A.toggleAntrean(id1);
  A.toggleAntrean(id2);
  assert.deepEqual(A.antreanLagu(), [id1, id2]);

  assert.equal(A.putarBerikutnya(id3), true);
  assert.deepEqual(A.antreanLagu(), [id3, id1, id2], 'Play Next harus menyisipkan di posisi terdepan (indeks 0)');

  assert.equal(A.putarBerikutnya(id2), true);
  assert.deepEqual(A.antreanLagu(), [id2, id3, id1], 'Play Next memindahkan lagu yang sudah ada ke depan tanpa duplikat');

  /* Uji drag-and-drop pada layar Antrean */
  await pramuatSubLayarMusik('musik-antrean');
  router.go('musik-antrean');
  const barisAntri = document.querySelectorAll('[data-antri-baris]');
  assert.equal(barisAntri.length, 3);
  barisAntri[2].dispatchEvent(new dom.window.Event('dragstart', { bubbles: true }));
  barisAntri[0].dispatchEvent(new dom.window.Event('dragover', { bubbles: true, cancelable: true }));
  barisAntri[0].dispatchEvent(new dom.window.Event('drop', { bubbles: true, cancelable: true }));
  assert.deepEqual(A.antreanLagu(), [id1, id2, id3], 'drag-and-drop antrean memindahkan indeks 2 ke 0');

  /* Uji tombol Putar berikutnya di Pustaka Lengkap */
  router.go('musik-pustaka');
  const btnNext = document.querySelector(`[data-pustaka="putar-berikut"][data-id="${id3}"]`);
  assert.ok(btnNext, 'tombol Putar berikutnya harus ada di Pustaka Lengkap');
  btnNext.click();
  assert.equal(A.antreanLagu()[0], id3);

  /* Uji drag-and-drop pada Detail Daftar Putar */
  const dlId = D.buatDaftar('Favorit Uji');
  D.tambahLagu(dlId, id1);
  D.tambahLagu(dlId, id2);
  D.tambahLagu(dlId, id3);
  router.go('musik-daftar');
  document.querySelector(`[data-dl="buka"][data-id="${dlId}"]`).click();
  const barisDl = document.querySelectorAll('[data-dl-baris]');
  assert.equal(barisDl.length, 3);
  barisDl[0].dispatchEvent(new dom.window.Event('dragstart', { bubbles: true }));
  barisDl[2].dispatchEvent(new dom.window.Event('drop', { bubbles: true, cancelable: true }));
  assert.deepEqual(D.daftarById(dlId).lagu, [id2, id3, id1], 'drag-and-drop playlist mengubah urutan lagu');
});

await uji('B14: Statistik mendengarkan (Top Lagu, Total Durasi, & Hapus 1 entri riwayat)', async () => {
  R.hapusRiwayat();
  R.aturRiwayatAktif(true);
  R.catatPutar(id1, 100000, 120);
  R.catatPutar(id2, 200000, 185);
  R.catatPutar(id2, 300000, 185);
  R.catatPutar(id3, 400000, 240);

  const st = R.statistikRiwayat(id => S.laguById(id)?.durasi || 0);
  assert.equal(st.total, 4);
  assert.equal(st.lagu, 3);
  assert.equal(st.totalDetik, 730);
  assert.equal(st.topLagu[0].id, id2);
  assert.equal(st.topLagu[0].jumlah, 2);
  assert.equal(R.formatDurasiRingkas(730), '12m 10d');
  assert.equal(R.formatDurasiRingkas(3665), '1j 1m');

  router.go('musik-riwayat');
  await tunggu();
  assert.equal(document.querySelector('[data-stat="total"]')?.textContent, '4');
  assert.equal(document.querySelector('[data-stat="unik"]')?.textContent, '3');
  assert.equal(document.querySelector('[data-stat="durasi"]')?.textContent, '12m 10d');
  assert.ok(document.querySelector('[data-riwayat-top]'), 'bagian Paling sering diputar harus tampil');

  const btnHapusSatu = document.querySelector('[data-riwayat="hapus-satu"][data-waktu="100000"]');
  assert.ok(btnHapusSatu, 'tombol hapus 1 entri riwayat harus tampil');
  btnHapusSatu.click();
  assert.equal(R.ambilRiwayat().length, 3, 'hanya 1 entri yang terhapus');
});

await uji('B16: Integrasi Musik ↔ Catatan ("Catat Momen Ini")', async () => {
  assert.equal(L.buatTeksMomenLagu({ nama: 'Senja', artis: 'Raka' }, 83), '🎵 Senja — Raka (1:23)');
  assert.equal(L.buatTeksMomenLagu({ nama: 'Instrumental', artis: '' }, 5), '🎵 Instrumental (0:05)');

  store.state.notes = [];
  store.state.openId = null;

  /* Kasus 1: belum ada catatan aktif -> buat catatan baru "Momen Musik" */
  const res1 = await catatMomenLagu(S.laguById(id1), 45);
  assert.equal(res1.baru, true);
  assert.equal(store.state.notes.length, 1);
  assert.equal(store.state.openId, res1.noteId);
  assert.ok(store.state.notes[0].blocks[0].content.includes('Lagu Satu'));
  assert.ok(store.state.notes[0].blocks[0].content.includes('0:45'));

  /* Kasus 2: sudah ada catatan aktif -> tambahkan blok ke catatan aktif */
  const res2 = await catatMomenLagu(S.laguById(id2), 92);
  assert.equal(res2.baru, false);
  assert.equal(res2.noteId, res1.noteId);
  assert.equal(store.state.notes[0].blocks.length, 2);
  assert.ok(store.state.notes[0].blocks[1].content.includes('Lagu Dua'));
  assert.ok(store.state.notes[0].blocks[1].content.includes('1:32'));

  /* Pastikan tombol Catat momen tampil di layar pemutar utama */
  S.tandaiTerakhir(id1);
  router.go('musik');
  assert.ok(document.querySelector('[data-mus="catat-momen"]'), 'tombol Catat momen harus ada di layar Pemutar');
});

await uji('i18n: 0 string Musik yang belum diterjemahkan ke EN & JA', () => {
  const en = fs.readFileSync(path.join(ROOT, 'docs/core/bahasa-en.js'), 'utf8');
  const ja = fs.readFileSync(path.join(ROOT, 'docs/core/bahasa-ja.js'), 'utf8');
  const keys = new Set(['Momen lagu dicatat di catatan baru', 'Momen lagu ditambahkan ke catatan', 'Buka catatan']);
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
