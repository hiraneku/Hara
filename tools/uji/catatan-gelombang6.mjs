/**
 * Uji otomatis Catatan Gelombang 6 (Bagian 6):
 *  6.1 Modularisasi 4 berkas monolitik (hamoji-data.js, sketsa-kanvas.js, sorot-kode.js, rumus-render.js)
 *      + verifikasi re-export kompatibel 100%
 *  6.2 Navigasi keyboard penuh & panduan pintasan (pindahBlokKeyboard, navigasiDaftarKeyboard, bukaPanduanPintasan)
 *  6.3 Tombol melayang Kembali ke atas (#ed-top-btn) untuk catatan panjang
 *  6.4 Kelengkapan kamus i18n EN & JA (bahasa-en.js & bahasa-ja.js) untuk seluruh string baru
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';

const root = resolve(process.cwd(), 'docs');
const indexHtml = readFileSync(resolve(root, 'index.html'), 'utf8');
const dom = new JSDOM(indexHtml, { url: 'http://localhost/' });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Event = dom.window.Event;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;

let lolos = 0;
let gagal = 0;
function cek(nama, kondisi, detail = '') {
  if (kondisi) {
    lolos++;
    console.log('  OK ', nama);
  } else {
    gagal++;
    console.error('  GAGAL', nama, detail);
  }
}

const appSrc = readFileSync(resolve(root, 'app.js'), 'utf8');
const qv = (appSrc.match(/\?v=\d+/) || [''])[0];
const imp = rel => import(`file://${resolve(root, rel)}${qv}`);

/* ════════ 6.1 MODULARISASI 4 MONOLIT + RE-EXPORT KOMPATIBEL ════════ */
console.log('— 6.1 Pemecahan 4 berkas monolitik & re-export kompatibel —');
{
  const modulBaru = [
    'notes/hamoji-data.js',
    'notes/editor/sketsa-kanvas.js',
    'notes/editor/sorot-kode.js',
    'notes/editor/rumus-render.js',
    'notes/pintasan.js',
  ];
  cek('6.1a kelima berkas modul hasil pemecahan & pintasan ada di docs/',
    modulBaru.every(p => existsSync(resolve(root, p))));

  const hData = await imp('notes/hamoji-data.js');
  const hMain = await imp('notes/hamoji.js');
  cek('6.1b hamoji.js mere-export HAMOJI_CUSTOM_PRESETS & HAMOJI_CATEGORIES identik dari hamoji-data.js',
    hMain.HAMOJI_CUSTOM_PRESETS === hData.HAMOJI_CUSTOM_PRESETS &&
    hMain.HAMOJI_CATEGORIES === hData.HAMOJI_CATEGORIES &&
    hData.HAMOJI_CUSTOM_PRESETS.length >= 40);

  const skKanvas = await imp('notes/editor/sketsa-kanvas.js');
  const skMain = await imp('notes/editor/sketsa.js');
  cek('6.1c sketsa.js mere-export terapkanFilterPindai identik dari sketsa-kanvas.js',
    skMain.terapkanFilterPindai === skKanvas.terapkanFilterPindai &&
    typeof skKanvas.svgDariJejak === 'function');

  const sorot = await imp('notes/editor/sorot-kode.js');
  const bMod = await imp('notes/editor/blok-modern.js');
  cek('6.1d blok-modern.js mere-export sorotSintaksisKode & terapkanSorotKodeBaca identik',
    bMod.sorotSintaksisKode === sorot.sorotSintaksisKode &&
    bMod.terapkanSorotKodeBaca === sorot.terapkanSorotKodeBaca &&
    sorot.sorotSintaksisKode('const x = 42;', 'js').includes('ck-kw'));

  const rumus = await imp('notes/editor/rumus-render.js');
  const bGen = await imp('notes/editor/blok-generasi-baru.js');
  cek('6.1e blok-generasi-baru.js mere-export renderRumusMatematika identik & KEYPAD_RUMUS_TABS lengkap',
    bGen.renderRumusMatematika === rumus.renderRumusMatematika &&
    Object.keys(rumus.KEYPAD_RUMUS_TABS).length === 3 &&
    rumus.renderRumusMatematika('\\frac{1}{2}').includes('math-frac'));
}

/* ════════ 6.2 NAVIGASI KEYBOARD PENUH & PANDUAN PINTASAN ════════ */
console.log('— 6.2 Navigasi keyboard penuh & lembar panduan pintasan —');
{
  const {
    daftarPintasanKeyboard, pindahBlokKeyboard, navigasiDaftarKeyboard, bukaPanduanPintasan,
  } = await imp('notes/pintasan.js');
  const router = await imp('core/router.js');

  const daftar = daftarPintasanKeyboard();
  cek('6.2a daftarPintasanKeyboard memiliki 2 grup (Editor & Daftar) berisi pintasan utama',
    daftar.length === 2 && daftar[0].item.length >= 5 && daftar[1].item.length >= 4);

  const wrap = document.getElementById('wrap');
  wrap.innerHTML = '<div class="ed"><div class="ed-doc" id="doc" contenteditable="true"></div></div>';
  const doc = document.getElementById('doc');
  doc.innerHTML =
    '<div class="b-p" data-bid="b1">Satu</div>' +
    '<div class="b-p" data-bid="b2">Dua</div>' +
    '<div class="b-p" data-bid="b3">Tiga</div>';
  const b2 = doc.children[1];
  const okUp = pindahBlokKeyboard(-1, b2);
  cek('6.2b pindahBlokKeyboard(-1) memindahkan blok b2 ke posisi teratas',
    okUp === true && doc.children[0].dataset.bid === 'b2' && doc.children[1].dataset.bid === 'b1');
  const okDown = pindahBlokKeyboard(1, b2);
  cek('6.2c pindahBlokKeyboard(+1) mengembalikan blok b2 ke posisi tengah',
    okDown === true && doc.children[0].dataset.bid === 'b1' && doc.children[1].dataset.bid === 'b2');
  cek('6.2d pindahBlokKeyboard(-1) pada blok pertama mengembalikan false (tidak keluar batas)',
    pindahBlokKeyboard(-1, doc.children[0]) === false);

  router.registerViews({
    notes: () => `<div id="notes-body">
      <button class="row" data-open="n1">Catatan 1</button>
      <button class="row" data-open="n2">Catatan 2</button>
    </div>`,
  }, { notes: 'Catatan' });
  router.go('notes');
  const t1 = navigasiDaftarKeyboard(1);
  const t2 = navigasiDaftarKeyboard(1);
  const t3 = navigasiDaftarKeyboard(-1);
  cek('6.2e navigasiDaftarKeyboard menggerakkan fokus panah bawah/atas antar .row[data-open]',
    t1?.dataset.open === 'n1' && t2?.dataset.open === 'n2' && t3?.dataset.open === 'n1');

  bukaPanduanPintasan();
  const pop = document.getElementById('pop');
  cek('6.2f bukaPanduanPintasan menampilkan bottom sheet .kb-help-sheet beserta <kbd>',
    !!pop.querySelector('.kb-help-sheet') && pop.querySelectorAll('.kb-key').length >= 9);
}

/* ════════ 6.3 TOMBOL MELAYANG KEMBALI KE ATAS (#ed-top-btn) ════════ */
console.log('— 6.3 Tombol melayang Kembali ke atas untuk catatan panjang —');
{
  const { harusTampilTombolKeAtas, perbaruiTombolKeAtas } = await imp('notes/navigasi-fokus.js');
  const router = await imp('core/router.js');

  cek('6.3a harusTampilTombolKeAtas false di bawah 420px & di luar editor',
    harusTampilTombolKeAtas(100, 'editor') === false &&
    harusTampilTombolKeAtas(800, 'notes') === false);
  cek('6.3b harusTampilTombolKeAtas true saat di editor & scrollY > 420',
    harusTampilTombolKeAtas(500, 'editor') === true);

  router.registerViews({ editor: () => '<div class="ed"><div class="ed-doc" id="doc"></div></div>' }, { editor: 'Editor' });
  router.go('editor');
  perbaruiTombolKeAtas(600);
  const btn = document.getElementById('ed-top-btn');
  cek('6.3c #ed-top-btn tampil saat scrollY=600 di editor & tersembunyi saat scrollY=0',
    !!btn && btn.hidden === false && perbaruiTombolKeAtas(0) === false && btn.hidden === true);
}

/* ════════ 6.4 KELENGKAPAN KAMUS i18n EN & JA ════════ */
console.log('— 6.4 Kelengkapan kamus i18n EN & JA untuk Gelombang 1–6 —');
{
  const { EN } = await imp('core/bahasa-en.js');
  const { JA } = await imp('core/bahasa-ja.js');
  const kunciWajib = [
    'Simpan Recovery Key',
    'Auto-lock catatan terkunci',
    'Ganti nama tag massal',
    'Pengelola pohon ruang',
    'Pratinjau draf pemulihan',
    'Filter cepat pencarian',
    'Pintasan keyboard',
    'Kembali ke atas',
    'Ringkas catatan (lokal)',
    'Dikte suara (catatan baru)',
  ];
  const hilangEn = kunciWajib.filter(k => !EN[k]);
  const hilangJa = kunciWajib.filter(k => !JA[k]);
  cek('6.4a kamus EN memuat seluruh kunci UI baru Gelombang 1–6', hilangEn.length === 0, hilangEn.join(', '));
  cek('6.4b kamus JA memuat seluruh kunci UI baru Gelombang 1–6', hilangJa.length === 0, hilangJa.join(', '));
}

console.log(`\nRingkasan Gelombang 6: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
