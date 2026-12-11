/* Pengujian menyeluruh Gelombang 1 Catatan V2 (jsdom):
   1. Cache kunci.js (0 JSON.parse berulang pada hot-path, sinkron terhadap mutasi)
   2. Menu ··· catatan terstruktur (.sh.nm-sheet, aksi cepat, kelompok, ikon tepat)
   3. Bagian atas editor ringkas (.ed-top-row, #qk-strip di bawah judul)
   4. Daftar catatan: kartu to-do collapsible, pencarian cepat inline (#notes-q)
      yang menjaga privasi catatan terkunci, hitungan ruang hierarkis, & Pilih di Grid
   5. Dialog lembar mandiri (.sh-dlg-wrap) pengganti prompt/confirm/alert
   6. Ikon akurat di index.html, slash.js, dan note-menu.js */

import { JSDOM } from 'jsdom';
import fs from 'fs';
import { indexedDB as fakeIDB } from 'fake-indexeddb';
import path from 'path';
import { fileURLToPath } from 'url';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const AKAR = process.cwd();

const htmlIndex = fs.readFileSync('docs/index.html', 'utf8');
const dom = new JSDOM(htmlIndex, { url: 'https://x.test/', pretendToBeVisual: true });
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of ['document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent', 'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter'])
  if (w[k] !== undefined) globalThis[k] = w[k];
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
const { state } = await st('core/store.js');
const router = await st('core/router.js');
const { makeNote, makeBlock } = await st('notes/note-model.js');
const kunci = await st('notes/kunci.js');
const menu = await st('notes/menus/note-menu.js');
const slash = await st('notes/menus/slash.js');
const ruang = await st('notes/ruang.js');
const pilih = await st('notes/pilih.js');
const sheet = await st('notes/sheet.js');
const listMod = await st('notes/views/list.js');

const d = w.document;
const sleep = (ms = 20) => new Promise(r => setTimeout(r, ms));
const klik = el => { if (el) el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, view: w })); };

let gagal = 0;
const oke = (nama, baik, det = '') => {
  if (!baik) { gagal++; console.log('FAIL', nama, det ? '\n      ' + det : ''); }
  else console.log('ok  ', nama);
};

/* ── 1. Cache kunci.js: hindari JSON.parse berulang ── */
await kunci.pasangKunci('k-uji-1', '1234');
const parseAsli = JSON.parse;
let hitungParse = 0;
JSON.parse = (...args) => { hitungParse++; return parseAsli(...args); };
const nUji = { id: 'k-uji-1' };
const nLain = { id: 'k-uji-lain' };
let hasilKunci = true;
for (let i = 0; i < 300; i++) {
  if (!kunci.punyaKunci(nUji) || kunci.punyaKunci(nLain)) hasilKunci = false;
}
JSON.parse = parseAsli;
oke('1a punyaKunci akurat & 0 JSON.parse pada 600 panggilan beruntun', hasilKunci && hitungParse === 0, `parse=${hitungParse}`);
kunci.lepasKunci('k-uji-1');
oke('1b lepasKunci langsung memperbarui cache', !kunci.punyaKunci(nUji));
localStorage.setItem('hara.v1.kunci', JSON.stringify({ 'k-ext': { s: 'a', h: 'b' } }));
oke('1c perubahan eksternal localStorage otomatis terdeteksi cache', kunci.punyaKunci({ id: 'k-ext' }));
localStorage.removeItem('hara.v1.kunci');
oke('1d hapus eksternal localStorage juga langsung terdeteksi', !kunci.punyaKunci({ id: 'k-ext' }));

/* ── 2. Ikon akurat di index.html, slash.js, dan note-menu.js ── */
oke('2a sprite memuat #i-volume dan #i-table', htmlIndex.includes('id="i-volume"') && htmlIndex.includes('id="i-table"'));
const navMusik = d.querySelector('.side [data-go="musik"] use')?.getAttribute('href');
const sheetMusik = d.querySelector('#sheet [data-go="musik"] use')?.getAttribute('href');
oke('2b ikon Musik di sidebar & FAB sheet memakai #i-music', navMusik === '#i-music' && sheetMusik === '#i-music', `${navMusik} / ${sheetMusik}`);
const slashAudio = slash.SLASH.find(x => x[3] === 'audio');
const slashTable = slash.SLASH.find(x => x[3] === 'table');
const slashFile = slash.SLASH.find(x => x[3] === 'file');
oke('2c ikon slash Memo suara (#i-mic), Tabel (#i-table), Lampiran (#i-clip)',
  slashAudio?.[0] === 'i-mic' && slashTable?.[0] === 'i-table' && slashFile?.[0] === 'i-clip');

/* ── 3. Menu ··· catatan terstruktur (.sh.nm-sheet) ── */
state.notes.splice(0);
const rInduk = ruang.tambahRuang('Kerja');
const rAnak = ruang.tambahRuang('Proyek A', rInduk.id);
const n1 = makeNote({
  id: 'g1-1', title: 'Rencana Peluncuran', folderId: rInduk.id, pinned: true,
  tags: ['produk'],
  blocks: [
    makeBlock({ type: 'todo', content: 'Siapkan presentasi utama', meta: { checked: false } }),
    makeBlock({ type: 'paragraph', content: 'Catatan strategi rilis kuartal depan.' }),
  ],
});
const n2 = makeNote({
  id: 'g1-2', title: 'Belanja Mingguan', folderId: rAnak.id,
  tags: ['rumah'],
  blocks: [makeBlock({ type: 'paragraph', content: 'Kopi, susu oat, buah segar.' })],
});
const nRahasia = makeNote({
  id: 'g1-3', title: 'Catatan Rahasia Strategi',
  blocks: [makeBlock({ type: 'paragraph', content: 'Kopi rahasia di brankas.' })],
});
state.notes.push(n1, n2, nRahasia);
await kunci.pasangKunci('g1-3', '4321');
state.openId = 'g1-1';
router.go('editor');
await sleep(30);

const mh = menu.menuCatatan();
const tmpMenu = d.createElement('div');
tmpMenu.innerHTML = mh;
oke('3a menu ··· memakai bottom sheet .sh.nm-sheet', !!tmpMenu.querySelector('.sh.nm-sheet'));
oke('3b menu ··· punya 4 tombol aksi cepat (.nm-quick)', tmpMenu.querySelectorAll('.nm-quick .nm-q').length === 4);
oke('3c semua 7 kendali baca (data-et) tetap tersedia',
  ['kecil', 'besar', 'cari', 'ganti', 'dafis', 'fokus-tulis', 'zen'].every(k => mh.includes(`data-et="${k}"`)));
oke('3d ikon menu TTS (#i-volume), Templat (#i-tpl), Riwayat (#i-history), Ganti (#i-replace)',
  mh.includes('#i-volume') && mh.includes('#i-tpl') && mh.includes('#i-history') && mh.includes('#i-replace'));

/* ── 4. Bagian atas editor lebih ringkas ── */
const topRow = d.querySelector('.ed-top-row');
const edTitle = d.querySelector('.ed-t');
const qkStrip = d.getElementById('qk-strip');
oke('4a .ed-top-row membungkus #ed-aksi-isi', !!topRow && !!topRow.querySelector('#ed-aksi-isi'));
oke('4b #qk-strip berada setelah judul catatan (bukan mendorong judul ke bawah)',
  !!(edTitle && qkStrip && (edTitle.compareDocumentPosition(qkStrip) & Node.DOCUMENT_POSITION_FOLLOWING)));

/* ── 5. Daftar catatan: to-do collapsible, pencarian cepat inline, hitungan ruang & Grid Pilih ── */
listMod.setTodoDaftarTerbuka(false);
listMod.setKueriDaftar('');
ruang.setRuangAktif(null);
router.go('notes');
await sleep(30);

const pillInduk = d.querySelector(`[data-ruang-pilih="${rInduk.id}"] .ruang-n`)?.textContent;
const pillAnak = d.querySelector(`[data-ruang-pilih="${rAnak.id}"] .ruang-n`)?.textContent;
oke('5a hitungan ruang induk mencakup sub-ruang (2) & sub-ruang (1)', pillInduk === '2' && pillAnak === '1', `${pillInduk}/${pillAnak}`);

const todoBtn = d.querySelector('[data-todo-lipat]');
const todoBody = d.querySelector('.todo-body');
oke('5b kartu Belum selesai default terlipat rapi (aria-expanded="false")',
  !!todoBtn && todoBtn.getAttribute('aria-expanded') === 'false' && !!todoBody && todoBody.hidden === true);
klik(todoBtn);
await sleep(10);
oke('5c klik header Belum selesai membuka daftar to-do & menyimpan status',
  todoBtn.getAttribute('aria-expanded') === 'true' && todoBody.hidden === false && listMod.todoDaftarTerbuka() === true);

const qIn = d.getElementById('notes-q');
oke('5d kolom pencarian cepat inline (#notes-q) tampil di daftar', !!qIn);
qIn.value = 'kopi';
qIn.dispatchEvent(new w.Event('input', { bubbles: true }));
await sleep(15);
const hasilIds = [...d.querySelectorAll('#notes-body .row[data-open]')].map(el => el.dataset.open);
oke('5e pencarian cepat memfilter cocok & tidak membocorkan catatan terkunci',
  hasilIds.length === 1 && hasilIds[0] === 'g1-2', JSON.stringify(hasilIds));
klik(d.querySelector('.nq-bar [data-nq-bersih]'));
await sleep(15);
oke('5f tombol bersihkan pencarian mengembalikan seluruh daftar',
  d.querySelectorAll('#notes-body .row[data-open]').length === 3 && qIn.value === '');

/* Mode Grid mendukung tombol Pilih & multi-select */
if (ruang.modeTampilDaftar() !== 'grid') ruang.toggleModeTampilDaftar();
router.go('notes');
await sleep(25);
const btnPilihGrid = d.querySelector('[data-pilih-buka]');
oke('5g mode Grid tetap menyediakan tombol Pilih', !!d.querySelector('.card.card-grid') && !!btnPilihGrid);
klik(btnPilihGrid);
await sleep(15);
klik(d.querySelector('.card.card-grid .row[data-open="g1-1"]'));
await sleep(15);
oke('5h mode Grid mendukung menandai catatan (multi-select)', pilih.sedangPilih() && pilih.jumlahPilih() === 1);
pilih.batalPilih();
ruang.toggleModeTampilDaftar();

/* ── 6. Dialog lembar mandiri (.sh-dlg-wrap) & bebas native prompt/confirm/alert ── */
const pKonf = sheet.konfirmasiSheet({ judul: 'Uji konfirmasi', pesan: 'Yakin lanjut?' });
await sleep(10);
oke('6a konfirmasiSheet membuka .sh-dlg-wrap', !!d.querySelector('.sh-dlg-wrap'));
klik(d.querySelector('.sh-dlg-wrap [data-dlg-ok]'));
oke('6b klik OK mengembalikan true', (await pKonf) === true);

const pInp = sheet.inputSheet({ judul: 'Uji input', nilaiAwal: 'awal' });
await sleep(10);
const inpEl = d.querySelector('.sh-dlg-wrap [data-dlg-in]');
inpEl.value = 'nilai baru';
klik(d.querySelector('.sh-dlg-wrap [data-dlg-ok]'));
oke('6c inputSheet mengembalikan teks yang diketik', (await pInp) === 'nilai baru');

const pBatal = sheet.inputSheet({ judul: 'Uji batal' });
await sleep(10);
d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
oke('6d Escape pada dialog lembar membatalkan (null)', (await pBatal) === null);

const pInfo = sheet.infoSheet({ judul: 'Komentar', pesan: 'Catatan halaman 2' });
await sleep(10);
klik(d.querySelector('.sh-dlg-wrap [data-dlg-ok]'));
await pInfo;
oke('6e infoSheet tampil & menutup bersih', !d.querySelector('.sh-dlg-wrap'));

const fileBersih = [
  'docs/notes/pdf/penampil.js',
  'docs/notes/pintar-aksi.js',
  'docs/notes/sinkronisasi-ui.js',
  'docs/notes/views/tugas.js',
];
const masihNative = fileBersih.filter(f => /\bwindow\.(prompt|confirm|alert)\b/.test(fs.readFileSync(f, 'utf8')));
oke('6f tidak ada lagi window.prompt/confirm/alert di file UI catatan', masihNative.length === 0, masihNative.join(', '));

console.log(gagal ? `ADA ${gagal} GAGAL` : 'SEMUA CATATAN GELOMBANG 1 OK');
process.exit(gagal ? 1 : 0);
