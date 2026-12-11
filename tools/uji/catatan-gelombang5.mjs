/**
 * Uji otomatis Catatan Gelombang 5 (Bagian 5):
 *  5.1 Perbaikan scroll/geser anti-stuck (.wrap/.main/base.css + core/scroll.js)
 *  5.2 Pratinjau draf pemulihan crash (ringkasanDrafRecovery & tombol [data-rec="preview"])
 *  5.3 Drag-and-drop blok dengan garis jatuh & haptik (hitungTargetJatuh, getarHaptik)
 *  5.4 Transklusi blok inline di Mode Baca & round-trip domToBlocks tanpa bocor HTML
 *  5.5 Aksesibilitas keyboard waveform & pemantauan gulir blok modern
 *  5.6 Chip filter satu ketuk di Pencarian Global & akses fitur pintar di menu ···
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(
  `<!doctype html><html><body>
    <div id="wrap"><div class="ed"><div class="ed-doc" id="doc"></div></div></div>
    <div id="pop"></div><div id="scrim"></div><div id="toast"></div>
  </body></html>`,
  { url: 'http://localhost/' },
);

globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.window.scrollTo = (x, y) => {
  dom.window.document.documentElement.scrollTop = y;
};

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

const root = resolve(process.cwd(), 'docs');
const appSrc = readFileSync(resolve(root, 'app.js'), 'utf8');
const qv = (appSrc.match(/\?v=\d+/) || [''])[0];
const imp = rel => import(`file://${resolve(root, rel)}${qv}`);

/* ════════ 5.1 ANTI-SCROLL-TRAP & CORE/SCROLL.JS ════════ */
console.log('— 5.1 Perbaikan scroll/geser Android & helper scroll tunggal —');
{
  const shellCss = readFileSync(resolve(root, 'styles/shell.css'), 'utf8');
  const baseCss = readFileSync(resolve(root, 'styles/base.css'), 'utf8');
  const notesCss = readFileSync(resolve(root, 'styles/notes.css'), 'utf8');

  const wrapRule = (shellCss.match(/\.wrap\{[^}]+\}/) || [''])[0];
  const mainRule = (shellCss.match(/\.main\{[^}]+\}/) || [''])[0];
  cek('5.1a .wrap bebas dari jebakan overflow-y:auto & overscroll-behavior-y:contain',
    !/overflow-y\s*:\s*auto/.test(wrapRule) && !/overscroll-behavior/.test(wrapRule), wrapRule);
  cek('5.1b .main memakai overflow-x:clip agar tidak membuat scroll trap / memutus sticky',
    /overflow-x\s*:\s*clip/.test(mainRule), mainRule);
  cek('5.1c base.css tidak lagi memasang overscroll-behavior-y:none pada html,body',
    !/html,\s*body\{[^}]*overscroll-behavior-y\s*:\s*none/.test(baseCss));
  const stkRule = (notesCss.match(/\.hamoji-sticker\s*\{[^}]+\}/) || [''])[0];
  cek('5.1d .hamoji-sticker default memakai touch-action:pan-y agar tidak menahan gulir',
    /touch-action\s*:\s*pan-y/.test(stkRule), stkRule);

  const { bacaGulir, aturGulir, pasangPantauGulir } = await imp('core/scroll.js');
  aturGulir(380);
  cek('5.1e aturGulir & bacaGulir menyinkronkan #wrap dan documentElement',
    bacaGulir() === 380 && document.getElementById('wrap').scrollTop === 380);

  let hitung = 0;
  const lepas = pasangPantauGulir(() => { hitung++; });
  window.dispatchEvent(new Event('scroll'));
  document.getElementById('wrap').dispatchEvent(new Event('scroll'));
  cek('5.1f pasangPantauGulir merespons gulir dari window maupun #wrap', hitung === 2, String(hitung));
  lepas();
  window.dispatchEvent(new Event('scroll'));
  cek('5.1g fungsi lepas menghentikan pemantauan gulir', hitung === 2);
}

/* ════════ 5.2 PRATINJAU DRAF PEMULIHAN CRASH ════════ */
console.log('— 5.2 Pratinjau draf pemulihan crash —');
{
  const { ringkasanDrafRecovery } = await imp('notes/editor-lifecycle.js');
  const catatan = {
    id: 'n1',
    title: 'Catatan Lama',
    blocks: [{ id: 'b1', type: 'paragraph', content: 'Isi tersimpan' }],
  };
  const draf = {
    title: 'Catatan Baru Draft',
    savedAt: 1700000000000,
    blocks: [
      { id: 'b1', type: 'paragraph', content: '<b>Paragraf</b> satu draf' },
      { id: 'b2', type: 'paragraph', content: 'Paragraf dua draf' },
    ],
  };
  const r = ringkasanDrafRecovery(draf, catatan);
  cek('5.2a ringkasanDrafRecovery mencatat judul berubah & jumlah blok akurat',
    r && r.judulBerubah === true && r.jumlahBlokDraf === 2 && r.jumlahBlokSimpan === 1);
  cek('5.2b cuplikan draf bersih dari tag HTML',
    r && r.cuplikan.length === 2 && r.cuplikan[0] === 'Paragraf satu draf');
}

/* ════════ 5.3 DRAG-AND-DROP GARIS JATUH & HAPTIK ════════ */
console.log('— 5.3 Drag-and-drop garis jatuh visual & haptik —');
{
  const { hitungTargetJatuh, getarHaptik } = await imp('notes/drag.js');
  const daftar = [
    { id: 'a', top: 0, height: 40 },
    { id: 'b', top: 50, height: 40 },
    { id: 'c', top: 100, height: 40 },
  ];
  const r1 = hitungTargetJatuh(daftar, 10);
  const r2 = hitungTargetJatuh(daftar, 85);
  cek('5.3a hitungTargetJatuh bagian atas blok → sebelum=true & garisY=top',
    r1 && r1.target.id === 'a' && r1.sebelum === true && r1.garisY === 0);
  cek('5.3b hitungTargetJatuh bagian bawah blok → sebelum=false & garisY=top+height',
    r2 && r2.target.id === 'b' && r2.sebelum === false && r2.garisY === 90);

  let vibrated = 0;
  dom.window.navigator.vibrate = ms => { vibrated = ms; return true; };
  const okV = getarHaptik(12);
  cek('5.3c getarHaptik memanggil navigator.vibrate dengan durasi tepat',
    okV === true && vibrated === 12);
}

/* ════════ 5.4 TRANSKLUSI BLOK INLINE MODE BACA ════════ */
console.log('— 5.4 Transklusi blok inline di Mode Baca —');
{
  const { terapkanTransklusiInline } = await imp('notes/transklusi.js');
  const { domToBlocks } = await imp('notes/note-model.js');
  const kunci = await imp('notes/kunci.js');

  await kunci.pasangKunci('s_lock', '1234');
  kunci.resetSesi();

  const notes = [
    {
      id: 's_ok', title: 'Sumber Biologi', deletedAt: null, archived: false,
      blocks: [{ id: 'bs1', type: 'paragraph', content: 'Mitokondria menghasilkan ATP.', meta: { ref: 'mito1' } }],
    },
    {
      id: 's_lock', title: 'Rahasia PIN', deletedAt: null, archived: false,
      blocks: [{ id: 'bs2', type: 'paragraph', content: 'SANDI-SANGAT-RAHASIA', meta: { ref: 'sec1' } }],
    },
  ];

  const doc = document.getElementById('doc');
  doc.innerHTML =
    `<div class="b-p" data-bid="b1">![[Sumber Biologi#^mito1]]</div>` +
    `<div class="b-p" data-bid="b2">![[Rahasia PIN#^sec1]]</div>` +
    `<div class="b-p" data-bid="b3">Paragraf biasa</div>`;

  const n = terapkanTransklusiInline(doc, true, notes);
  cek('5.4a terapkanTransklusiInline(true) merender 2 blok rujukan', n === 2);
  cek('5.4b blok sumber terbuka menampilkan isi live & tombol lompat ke sumber',
    doc.children[0].textContent.includes('Mitokondria menghasilkan ATP.') &&
    !!doc.children[0].querySelector('[data-dm-buka="s_ok"][data-dm-bid="bs1"]'));
  cek('5.4c blok sumber terkunci tidak membocorkan isi rahasia',
    !doc.children[1].textContent.includes('SANDI-SANGAT-RAHASIA') &&
    !!doc.children[1].querySelector('.b-trans-lock'));

  const parsedSaatBaca = domToBlocks(doc);
  cek('5.4d domToBlocks saat Mode Baca tetap menyimpan sintaks asli ![[...]] tanpa bocor HTML',
    parsedSaatBaca[0].content === '![[Sumber Biologi#^mito1]]' &&
    parsedSaatBaca[1].content === '![[Rahasia PIN#^sec1]]');

  terapkanTransklusiInline(doc, false, notes);
  cek('5.4e terapkanTransklusiInline(false) memulihkan teks asli dan melepas dataset.rawTransklusi',
    doc.children[0].textContent === '![[Sumber Biologi#^mito1]]' &&
    doc.children[0].dataset.rawTransklusi === undefined);
}

/* ════════ 5.5 WAVEFORM KEYBOARD & SCROLL BLOK MODERN ════════ */
console.log('— 5.5 Aksesibilitas keyboard waveform & pemantauan gulir blok modern —');
{
  const src = readFileSync(resolve(root, 'notes/editor/blok-modern.js'), 'utf8');
  cek('5.5a blok-modern.js menggunakan pasangPantauGulir untuk mengikuti gulir dokumen',
    src.includes('pasangPantauGulir('));
  cek('5.5b blok-modern.js menangani ArrowLeft/ArrowRight pada [data-aud-wave]',
    src.includes("closest('[data-aud-wave]')") && src.includes("e.key === 'ArrowRight'"));
}

/* ════════ 5.6 CHIP FILTER SATU KETUK & AKSES FITUR PINTAR ════════ */
console.log('— 5.6 Chip filter satu ketuk & akses fitur pintar di menu ··· —');
{
  const { toggleOperatorKueri, miscViews, OPERATOR_CEPAT } = await imp('notes/views/misc.js');
  const { menuCatatan } = await imp('notes/menus/note-menu.js');
  const { state } = await imp('core/store.js');

  const q1 = toggleOperatorKueri('biologi', 'has:pdf');
  const q2 = toggleOperatorKueri(q1, 'has:ocr');
  const q3 = toggleOperatorKueri(q2, 'HAS:PDF');
  cek('5.6a toggleOperatorKueri menambah & melepas operator bersih case-insensitive',
    q1 === 'biologi has:pdf' && q2 === 'biologi has:pdf has:ocr' && q3 === 'biologi has:ocr',
    JSON.stringify({ q1, q2, q3 }));

  const htmlCari = miscViews.search();
  cek('5.6b miscViews.search merender .cari-op-bar beserta seluruh OPERATOR_CEPAT',
    htmlCari.includes('class="cari-op-bar"') &&
    OPERATOR_CEPAT.every(x => htmlCari.includes(`data-cari-op="${x.op}"`)));

  state.notes.push({ id: 'n_menu', title: 'Uji Menu', blocks: [{ id: 'bm1', type: 'paragraph', content: 'Hai' }], tags: [] });
  state.openId = 'n_menu';
  const htmlMenu = menuCatatan();
  cek('5.6c menuCatatan memuat tombol 1 ketuk pintar, dikte, dan aturan',
    htmlMenu.includes('data-note-act="pintar"') &&
    htmlMenu.includes('data-note-act="dikte"') &&
    htmlMenu.includes('data-note-act="aturan"'));
}

console.log(`\nRingkasan Gelombang 5: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
