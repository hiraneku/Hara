/* Uji transisi layar yang halus & optimasi performa UI Hara.
   - Arah transisi router (maju / balik / tab) & tidak memicu ulang saat { segar: true }
   - Pembersihan kelas animasi setelah animationend agar transform tidak tersisa
   - Progres baca memakai transform scaleX (GPU) dan scroll memory tetap akurat
   - Kontrak CSS: transisi layar, sheet/palette/pop/toast halus, reduced-motion,
     dan tanpa will-change permanen di baris diam (.srow-b). */

import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const AKAR = process.cwd();

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://x.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of ['document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent', 'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter']) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:x/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
const st = (...p) => import(`${AKAR}/docs/${p.join('/')}?v=${V}`);
await st('app.js');

const router = await st('core/router.js');
const { state } = await st('core/store.js');
const { makeNote, makeBlock } = await st('notes/note-model.js');
const { simpanPosisiGulir, ambilPosisiGulir, perbaruiGarisProgresBaca } = await st('notes/navigasi-fokus.js');
const { setModeBaca } = await st('notes/mode-baca.js');

const d = w.document;
const wrap = d.getElementById('wrap');
const title = d.getElementById('title');

let gagal = 0;
let total = 0;
const oke = (nama, baik, det = '') => {
  total++;
  if (!baik) {
    gagal++;
    console.log('FAIL', nama, det ? '\n      ' + det : '');
  } else {
    console.log('ok  ', nama);
  }
};

/* ── 1. Arah transisi murni ── */
oke('home → notes = maju', router.arahTransisi('home', 'notes') === 'maju');
oke('home → musik = maju', router.arahTransisi('home', 'musik') === 'maju');
oke('home → renamer = maju', router.arahTransisi('home', 'renamer') === 'maju');
oke('musik → musik-eq (induk ke anak) = maju', router.arahTransisi('musik', 'musik-eq') === 'maju');
oke('musik-eq → musik (anak ke induk) = balik', router.arahTransisi('musik-eq', 'musik') === 'balik');
oke('notes → editor = maju', router.arahTransisi('notes', 'editor') === 'maju');
oke('editor → notes = balik', router.arahTransisi('editor', 'notes') === 'balik');
oke('notes → home = balik', router.arahTransisi('notes', 'home') === 'balik');
oke('notes → task (tab sejajar) = tab', router.arahTransisi('notes', 'task') === 'tab');
oke('layar sama = null', router.arahTransisi('notes', 'notes') === null);

/* ── 2. Transisi DOM & pembersihan kelas ── */
router.go('home', { tanpaAnimasi: true });
router.go('notes');
oke('masuk ke Catatan dari Beranda memberi kelas tr-maju', wrap.classList.contains('tr-maju'));
oke('judul berubah memberi kelas tr-judul', title.classList.contains('tr-judul'));

/* Simulasikan animationend pada anak #wrap → kelas transisi langsung dibersihkan */
const anak = wrap.firstElementChild;
if (anak) anak.dispatchEvent(new w.Event('animationend', { bubbles: true }));
oke('animationend membersihkan tr-maju dari #wrap', !wrap.classList.contains('tr-maju'));

router.go('task');
oke('Catatan → Tugas memberi kelas tr-tab', wrap.classList.contains('tr-tab'));

router.go('task', { segar: true });
oke('go({ segar: true }) tidak memberi kelas animasi baru', !wrap.classList.contains('tr-maju') && !wrap.classList.contains('tr-balik') && !wrap.classList.contains('tr-tab'));

router.go('musik');
oke('masuk ke alat Musik memberi kelas tr-maju', wrap.classList.contains('tr-maju'));
router.go('musik-eq');
oke('Musik → Ekualiser memberi kelas tr-maju', wrap.classList.contains('tr-maju'));
router.kembali();
oke('kembali() dari Ekualiser ke induk (musik-efek) memberi kelas tr-balik', router.cur === 'musik-efek' && wrap.classList.contains('tr-balik'));
router.kembali();
oke('kembali() kedua dari Efek ke Musik memberi kelas tr-balik', router.cur === 'musik' && wrap.classList.contains('tr-balik'));

/* ── 3. Optimasi scroll memory & progress bar GPU ── */
state.notes.splice(0);
state.notes.push(makeNote({
  id: 'opt1',
  title: 'Uji Optimasi',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  blocks: [makeBlock({ type: 'paragraph', content: 'isi catatan' })],
}));
state.openId = 'opt1';
router.go('editor');
simpanPosisiGulir('opt1', 315);
oke('simpanPosisiGulir + ambilPosisiGulir akurat', ambilPosisiGulir('opt1') === 315);

setModeBaca(true);
perbaruiGarisProgresBaca();
const isiProgres = d.getElementById('baca-progres-isi');
oke('garis progres baca memakai transform scaleX', !!isiProgres && /scaleX\(/.test(isiProgres.style.transform || ''), isiProgres?.style.transform);
setModeBaca(false);

/* ── 4. Kontrak CSS animasi & performa ── */
const cssBase = fs.readFileSync('docs/styles/base.css', 'utf8');
const cssShell = fs.readFileSync('docs/styles/shell.css', 'utf8');
const cssNotes = fs.readFileSync('docs/styles/notes.css', 'utf8');

oke('base.css memiliki touch-action:manipulation dan reduced-motion',
  /touch-action:\s*manipulation/.test(cssBase) && /prefers-reduced-motion:\s*reduce/.test(cssBase));
oke('shell.css memiliki keyframes transisi maju, balik, tab, judul',
  /@keyframes hara-in-maju/.test(cssShell) && /@keyframes hara-in-balik/.test(cssShell) &&
  /@keyframes hara-in-tab/.test(cssShell) && /@keyframes hara-judul-in/.test(cssShell));
oke('notes.css memiliki animasi pop-muncul, modal-muncul, mech-naik, panel-masuk',
  /@keyframes pop-muncul/.test(cssNotes) && /@keyframes modal-muncul/.test(cssNotes) &&
  /@keyframes mech-naik/.test(cssNotes) && /@keyframes panel-masuk/.test(cssNotes));
const srowRule = cssNotes.match(/\.srow-b\{[^}]*\}/)?.[0] || '';
oke('.srow-b diam tidak memasang will-change:transform permanen', !/will-change:\s*transform/.test(srowRule), srowRule);
oke('.srow.swiping .srow-b memasang will-change hanya saat digeser', /\.srow\.swiping \.srow-b\{[^}]*will-change:\s*transform/.test(cssNotes));

console.log(`\nTotal: ${total} · Lulus: ${total - gagal} · Gagal: ${gagal}`);
process.exit(gagal ? 1 : 0);
