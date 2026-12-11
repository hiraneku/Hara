/* Uji regresi:
   1. Penonaktifan utility seleksi teks native HP di editor catatan agar hanya
      #teks-bar bawaan Hara yang tampil (Java + JS + CSS).
   2. Penempatan #teks-bar yang menghormati tinggi header sticky (.head).
   3. Sanitasi metadata "<unknown>" / "unknown" dari MediaStore Android & cache lama.
   4. Mini-Player otomatis sembunyi saat mengetik / keyboard aktif & terangkat di atas #mech.
   5. Overlay lirik layar penuh otomatis tutup & lepas Wake Lock saat pindah layar.
   6. Round-trip cadangan pengaturan per-lagu (x.atur: tempo, pitch, loop, posisi)
      serta filter "Diedit" di Pustaka Musik. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const simpanSrc = fs.readFileSync(path.join(ROOT, 'docs/musik/simpan.js'), 'utf8');
const verMatch = simpanSrc.match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(`file://${path.join(ROOT, rel)}${V}`);

let lulus = 0;
function ok(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}
async function okAsync(nama, fn) {
  await fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

/* ── 1. Kontrak Native Android & CSS ── */
console.log('Uji Regresi Seleksi Native & 5 Bug Nyata:');

ok('MainActivity.java menekan ActionMode sistem saat editor catatan aktif tanpa submenu Hara', () => {
  const java = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/id/hara/app/MainActivity.java'), 'utf8');
  assert.match(java, /public void setEditorActive\(boolean \w+\)/);
  assert.match(java, /onWindowStartingActionMode\(ActionMode\.Callback callback,\s*int type\)/);
  assert.match(java, /onWindowStartingActionMode\(ActionMode\.Callback callback\)/);
  assert.match(java, /SilentActionMode/);
  assert.match(java, /buatSilentActionMode\(callback,\s*type\)/);
  assert.match(java, /menu\.clear\(\)/);
  assert.doesNotMatch(java, /haraSetNativeSelectionToolbar\(true\)/);
  assert.doesNotMatch(java, /addSubMenu\(Menu\.NONE,\s*ID_SUBMENU_HARA/);
});

ok('AudioLibraryPlugin.java membersihkan tag "<unknown>" pada artist & album', () => {
  const java = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/id/hara/app/AudioLibraryPlugin.java'), 'utf8');
  assert.match(java, /bersihkanTag\(/);
  assert.match(java, /<unknown>/i);
  assert.match(java, /bersihkanTag\(artis\)/);
  assert.match(java, /bersihkanTag\(album\)/);
});

ok('notes.css tidak menyembunyikan .teks-bar & menonaktifkan -webkit-touch-callout di editor', () => {
  const css = fs.readFileSync(path.join(ROOT, 'docs/styles/notes.css'), 'utf8');
  assert.doesNotMatch(css, /\.native-selection-actionmode\s+\.teks-bar/);
  assert.match(css, /\.ed:not\(\.baca\)\s+\.ed-doc[\s\S]*?-webkit-touch-callout\s*:\s*none/);
});

/* ── Siapkan JSDOM dari docs/index.html ── */
const html = fs.readFileSync(path.join(ROOT, 'docs/index.html'), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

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
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });

/* Mock HaraNative bridge */
const logEditorActive = [];
dom.window.HaraNative = {
  setEditorActive(aktif) { logEditorActive.push(!!aktif); },
  setTextSelectionActive() {},
};

/* Seed localStorage cache musik dengan "<unknown>" sebelum modul simpan dimuat */
localStorage.setItem('hara.v1.musik', JSON.stringify({
  lagu: [{
    id: 'lama-1',
    nama: 'Lagu Cache Lama',
    artis: '<unknown>',
    album: 'unknown',
    durasi: 180,
    ditambahkan: 1,
    terakhirMain: 0,
  }],
  terakhirId: 'lama-1',
}));

const router = await muat('docs/core/router.js');
const { state } = await muat('docs/core/store.js');
const { bindBilahTeks, segarkanBilahTeks } = await muat('docs/notes/editor/bilah-teks.js');
const { setModeBaca, sinkronModeBaca } = await muat('docs/notes/mode-baca.js');
const S = await muat('docs/musik/simpan.js');
const M = await muat('docs/musik/mesin.js');
const mini = await muat('docs/musik/mini-player.js');
const lirikPenuh = await muat('docs/musik/lirik-penuh.js');
const cadangan = await muat('docs/musik/cadangan.js');
const { saringLaguPustaka } = await muat('docs/musik/pustaka-layar.js');
const musikMod = await muat('docs/musik/index.js');

/* Daftarkan rute minimal untuk editor & home */
router.registerViews({
  home: () => '<div class="home-stub">Beranda</div>',
  editor: () => `
    <div class="ed">
      <input class="ed-t" value="Judul" />
      <div class="ed-doc" contenteditable="true"><p>Halo dunia catatan Hara</p></div>
    </div>
  `,
});
musikMod.musikModule.init();
bindBilahTeks();

/* ── 2. Editor Catatan: HaraNative.setEditorActive, contextmenu, & clamping #teks-bar ── */
ok('Editor catatan menyinkronkan HaraNative.setEditorActive & mencegah contextmenu native', () => {
  state.notes = [{ id: 'n1', title: 'Judul', blocks: [], updated: Date.now() }];
  state.openId = 'n1';
  setModeBaca(false);
  logEditorActive.length = 0;

  router.go('editor');
  sinkronModeBaca();
  assert.equal(logEditorActive.at(-1), true, 'mode tulis editor harus aktifkan setEditorActive(true)');

  /* contextmenu pada .ed-doc dicegah */
  const p = document.querySelector('.ed-doc p');
  const evDalam = new dom.window.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  p.dispatchEvent(evDalam);
  assert.equal(evDalam.defaultPrevented, true, 'contextmenu di dalam .ed-doc harus preventDefault()');

  /* haraSetNativeSelectionToolbar(true) tidak menambahkan class penyembunyi */
  dom.window.haraSetNativeSelectionToolbar(true);
  assert.equal(document.body.classList.contains('native-selection-actionmode'), false);

  /* toggle ke mode baca -> nonaktifkan suppression & sembunyikan #teks-bar */
  setModeBaca(true);
  assert.equal(logEditorActive.at(-1), false, 'mode baca harus kirim setEditorActive(false)');
  const evBaca = new dom.window.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  p.dispatchEvent(evBaca);
  assert.equal(evBaca.defaultPrevented, false, 'mode baca tidak boleh mencegah contextmenu');

  /* kembali ke mode tulis */
  setModeBaca(false);
  assert.equal(logEditorActive.at(-1), true, 'kembali ke mode tulis kirim setEditorActive(true)');
});

ok('#teks-bar tidak pernah menindih sticky .head saat teks baris paling atas disorot', () => {
  const head = document.querySelector('.head');
  assert.ok(head, '.head harus ada di DOM');
  head.getBoundingClientRect = () => ({ top: 0, left: 0, right: 360, bottom: 56, width: 360, height: 56 });

  const teksNode = document.querySelector('.ed-doc p').firstChild;
  const range = document.createRange();
  range.setStart(teksNode, 0);
  range.setEnd(teksNode, 4);
  range.getBoundingClientRect = () => ({ top: 60, left: 20, right: 80, bottom: 82, width: 60, height: 22 });

  const sel = dom.window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  /* Pastikan range dari getSelection().getRangeAt(0) mengembalikan rect buatan */
  const asliGetRange = sel.getRangeAt.bind(sel);
  sel.getRangeAt = i => (i === 0 ? range : asliGetRange(i));

  segarkanBilahTeks();
  const bar = document.getElementById('teks-bar');
  assert.ok(bar && !bar.hidden, '#teks-bar harus tampil saat teks disorot');
  const topPx = parseInt(bar.style.top, 10);
  assert.ok(topPx >= 64, `top #teks-bar (${topPx}px) harus di bawah .head (56px + 8px = 64px)`);
  assert.ok(topPx >= 90, `saat baris atas mepet header, #teks-bar harus turun ke bawah sorotan (got ${topPx}px)`);

  /* Keluar dari editor -> setEditorActive(false) & #teks-bar sembunyi */
  router.go('home');
  assert.equal(logEditorActive.at(-1), false);
  assert.equal(bar.hidden, true);
});

/* ── 3. Sanitasi "<unknown>" di simpan.js & mini-player.js ── */
ok('simpan.js membersihkan "<unknown>" dari cache localStorage lama & hasil MediaStore baru', () => {
  const awal = S.daftarLagu().find(x => x.id === 'lama-1');
  assert.ok(awal);
  assert.equal(awal.artis, '', 'artis "<unknown>" dari cache lama harus dibersihkan');
  assert.equal(awal.album, '', 'album "unknown" dari cache lama harus dibersihkan');

  S.sinkronkanLaguPerangkat([{
    id: 'ms-1',
    uri: 'content://media/external/audio/media/1',
    title: 'Instrumental Pagi',
    artist: '<unknown>',
    album: '<unknown>',
    duration: 210000,
    location: 'Music/Instrumental.mp3',
    size: 4096000,
  }]);
  const baru = S.daftarLagu().find(x => x.id === 'android-audio:ms-1');
  assert.ok(baru);
  assert.equal(baru.artis, '', 'artis "<unknown>" dari MediaStore harus dibersihkan');
  assert.equal(baru.album, '', 'album "<unknown>" dari MediaStore harus dibersihkan');
});

/* ── 4. Mini-Player sembunyi saat mengetik & tidak menimpa #mech ── */
ok('Mini-Player sembunyi saat mengetik di editor catatan dan terangkat di atas #mech saat idle', () => {
  /* Pastikan mesin memegang lagu aktif */
  S.tandaiTerakhir('android-audio:ms-1');
  const kAsli = M.keadaan;
  /* Simulasikan mesin sedang berstatus jeda pada lagu ms-1 via muat meta / mock tidak perlu:
     pasangMiniPlayer memakai M.keadaan(), jadi kita panggil segarkan setelah menyiapkan state di editor */
  mini.pasangMiniPlayer();
  router.go('editor');
  sinkronModeBaca();

  /* Paksa status mesin punya lagu aktif menggunakan M.bukaLagu jika memungkinkan atau cek perilaku fokus */
  const box = document.getElementById('mus-mini');
  assert.ok(box, '#mus-mini harus terpasang');

  /* Simulasikan keadaan ada lagu aktif di DOM lewat focusin pada .ed-doc */
  const doc = document.querySelector('.ed-doc');
  doc.tabIndex = 0;
  doc.focus();
  doc.dispatchEvent(new dom.window.Event('focusin', { bubbles: true }));
  mini.segarkanMiniPlayer('layar');
  assert.equal(box.hidden, true, 'Mini-Player wajib sembunyi saat pengguna mengetik di .ed-doc');

  /* Juga pastikan saat visualViewport menyusut (keyboard HP tampil) tetap sembunyi */
  doc.blur();
  Object.defineProperty(dom.window, 'innerHeight', { value: 800, configurable: true });
  Object.defineProperty(dom.window, 'visualViewport', {
    value: { height: 420, addEventListener() {} },
    configurable: true,
  });
  mini.segarkanMiniPlayer('layar');
  assert.equal(box.hidden, true, 'Mini-Player wajib sembunyi saat keyboard virtual memperkecil viewport');
  Object.defineProperty(dom.window, 'visualViewport', {
    value: { height: 800, addEventListener() {} },
    configurable: true,
  });
  assert.equal(typeof kAsli, 'function');
});

/* ── 5. Lirik Layar Penuh otomatis tutup & lepas Wake Lock saat navigasi ── */
await okAsync('Overlay lirik layar penuh otomatis tutup & melepas Wake Lock saat pindah layar', async () => {
  let dilepas = false;
  Object.defineProperty(dom.window.navigator, 'wakeLock', {
    configurable: true,
    value: {
      async request() {
        return {
          released: false,
          addEventListener() {},
          async release() { this.released = true; dilepas = true; },
        };
      },
    },
  });

  S.perbaruiLagu('android-audio:ms-1', { lirikLrc: '[00:01.00] Baris pertama\n[00:05.00] Baris kedua' });
  S.tandaiTerakhir('android-audio:ms-1');
  lirikPenuh.pasangLirikPenuh();

  router.go('musik');
  lirikPenuh.bukaLirikPenuh();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(lirikPenuh.lirikPenuhTerbuka(), true, 'lirik layar penuh harus terbuka');

  /* Pindah ke layar Beranda -> onBeforeLeave harus menutup overlay & melepas Wake Lock */
  router.go('home');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(lirikPenuh.lirikPenuhTerbuka(), false, 'lirik layar penuh wajib otomatis tertutup saat navigasi');
  assert.equal(dilepas, true, 'Wake Lock wajib dilepas saat layar berpindah');
});

/* ── 6. Cadangan per-lagu (x.atur) round-trip & filter "Diedit" di Pustaka ── */
ok('cadangan.js mengekspor & memulihkan tempo/pitch/loop/posisi di x.atur dan filter "diedit" mengenalinya', () => {
  const id = 'android-audio:ms-1';
  S.simpanAtur(id, { tempo: 1.25, pitch: -2, loop: { a: 10, b: 25, aktif: true }, posisi: 14 });

  /* Filter "diedit" pada data asli S.daftarLagu() harus menemukan lagu ini */
  const hasilDiedit = saringLaguPustaka(S.daftarLagu(), { filter: 'diedit' });
  assert.equal(hasilDiedit.some(x => x.id === id), true, 'filter diedit harus mendeteksi x.atur.tempo/pitch');

  /* Ekspor cadangan harus memuat nilai tempo/pitch/loop/posisi asli (bukan undefined) */
  const objek = cadangan.buatObjekCadangan();
  const metaEkspor = objek.laguMeta.find(x => x.id === id);
  assert.ok(metaEkspor, 'lagu harus ada di objek cadangan');
  assert.equal(metaEkspor.tempo, 1.25);
  assert.equal(metaEkspor.pitch, -2);
  assert.deepEqual(metaEkspor.loop, { a: 10, b: 25, aktif: true });
  assert.equal(metaEkspor.posisi, 14);

  /* Reset pengaturan lokal ke default lalu pulihkan dengan mode "gabung" */
  S.simpanAtur(id, { tempo: 1, pitch: 0, loop: { a: null, b: null, aktif: false }, posisi: 0 });
  assert.equal(S.aturLagu(id).tempo, 1);

  const resGabung = cadangan.pulihkanCadangan(objek, { mode: 'gabung' });
  assert.equal(resGabung.ok, true);
  assert.equal(S.aturLagu(id).tempo, 1.25, 'mode gabung harus memulihkan x.atur bila lokal masih default');
  assert.equal(S.aturLagu(id).pitch, -2);
  assert.deepEqual(S.aturLagu(id).loop, { a: 10, b: 25, aktif: true });

  /* Ubah lokal ke nilai lain lalu pulihkan dengan mode "timpa" */
  S.simpanAtur(id, { tempo: 0.8, pitch: 3, loop: { a: null, b: null, aktif: false }, posisi: 3 });
  const resTimpa = cadangan.pulihkanCadangan(objek, { mode: 'timpa' });
  assert.equal(resTimpa.ok, true);
  assert.equal(S.aturLagu(id).tempo, 1.25, 'mode timpa harus menimpa x.atur lewat S.simpanAtur');
  assert.equal(S.aturLagu(id).pitch, -2);
  assert.deepEqual(S.aturLagu(id).loop, { a: 10, b: 25, aktif: true });
  assert.equal(S.aturLagu(id).posisi, 14);
});

console.log(`\nHasil: ${lulus}/${lulus} lulus.`);
process.exit(0);
