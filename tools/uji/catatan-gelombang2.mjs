/* Uji Gelombang 2 Catatan (jsdom + audit graf import statis):
   1. Audit static cold-start graph: 21+ modul berat 0% di startup (>10.000 LOC deferred)
   2. Pemecahan monolit docs/notes/index.js (<260 LOC) & modul jembatan ringan
   3. Verifikasi pemuatan on-demand (lazy-load) nyata di DOM: Hamoji, Ujian,
      Sinkronisasi, Statistik, Fokus, Ambience, Templat, Data-IO, Belajar, Hitung Inline
   4. Windowed Virtualization (>120 catatan): DOM bounded saat 300 catatan,
      scroll menggeser jendela, mode Pilih sinkron lewat hara:virt-render,
      idDaftarNotes() tetap utuh 300, lepas bersih saat difilter. */

import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const root = process.cwd();

let total = 0, fail = 0;
function ok(nama, cond, detail = '') {
  total++;
  if (cond) console.log('ok  ', nama);
  else { fail++; console.log('GAGAL', nama, detail ? '— ' + detail : ''); }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ════════ 1. AUDIT STATIC IMPORT GRAPH COLD START ════════ */
console.log('── 1. Audit Cold-Start Import Graph & Pemecahan Monolit ──');
{
  const visited = new Set();
  function walk(rel) {
    const full = path.resolve('docs', rel);
    if (visited.has(full) || !fs.existsSync(full)) return;
    visited.add(full);
    const src = fs.readFileSync(full, 'utf8');
    const re = /^\s*(?:import|export)\s+(?:[^'"]+from\s+)?['"]([^'"]+)['"]/gm;
    let m;
    while ((m = re.exec(src))) {
      const target = m[1].split('?')[0];
      if (!target.startsWith('.')) continue;
      const next = path.relative('docs', path.resolve(path.dirname(full), target));
      walk(next);
    }
  }
  walk('app.js');
  const staticList = new Set([...visited].map(f => path.relative('docs', f)));

  const berat = [
    'notes/hamoji.js',
    'notes/hamoji-gambar.js',
    'notes/pdf/penampil.js',
    'notes/data-io.js',
    'notes/belajar-materi.js',
    'notes/ujian.js',
    'notes/fitur-lanjutan-ui.js',
    'notes/papan.js',
    'notes/alat-cerdas.js',
    'notes/statistik-ui.js',
    'notes/statistik.js',
    'notes/sinkronisasi-ui.js',
    'notes/fokus.js',
    'notes/ambience.js',
    'notes/share.js',
    'notes/templat.js',
    'notes/kertas.js',
    'notes/cari-ganti.js',
    'notes/info-catatan.js',
    'renamer/alat.js',
    'core/enkripsi.js',
    'core/suara.js',
  ];
  const bocor = berat.filter(b => staticList.has(b));
  ok('1a 22 modul sekunder berat TIDAK ada di static cold-start graph app.js',
    bocor.length === 0, bocor.join(', '));

  const allJs = [];
  (function scan(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) scan(p);
      else if (e.name.endsWith('.js')) allJs.push(path.relative('docs', p));
    }
  })('docs');
  const deferred = allJs.filter(f => !staticList.has(f) && !f.startsWith('vendor/'));
  const defLoc = deferred.reduce((s, f) => s + fs.readFileSync(path.join('docs', f), 'utf8').split('\n').length, 0);
  ok('1b total kode yang ditunda dari cold start > 10.000 LOC', defLoc > 10000, `${deferred.length} berkas, ${defLoc} LOC`);

  const idxLoc = fs.readFileSync('docs/notes/index.js', 'utf8').split('\n').length;
  ok('1c docs/notes/index.js sudah ramping (<260 LOC, dari 1.280 LOC)', idxLoc < 260, `${idxLoc} LOC`);

  const modulBaru = [
    'docs/notes/editor-lifecycle.js',
    'docs/notes/pengaturan-ui.js',
    'docs/notes/daftar-events.js',
    'docs/notes/daftar-virtual.js',
    'docs/notes/hamoji-ringan.js',
    'docs/notes/belajar-jembatan.js',
    'docs/notes/lazy-loader.js',
    'docs/notes/berkas-unduh.js',
    'docs/notes/tugas-sumber.js',
    'docs/notes/editor/hitung-inline.js',
  ];
  ok('1d semua modul hasil pemecahan & jembatan Gelombang 2 ada',
    modulBaru.every(p => fs.existsSync(p)),
    modulBaru.filter(p => !fs.existsSync(p)).join(', '));

  const css = fs.readFileSync('docs/styles/notes.css', 'utf8');
  ok('1e CSS notes.css memasang content-visibility:auto & .card-virt',
    css.includes('content-visibility:auto') && css.includes('.card-virt'));
}

/* ════════ 2. SETUP JSDOM & BOOT APLIKASI ════════ */
const html = fs.readFileSync('docs/index.html', 'utf8');
const dom = new JSDOM(html, { url: 'https://gelombang2.test/', pretendToBeVisual: true });
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent', 'KeyboardEvent',
  'Event', 'InputEvent', 'CustomEvent', 'localStorage', 'Image', 'Blob', 'NodeFilter',
  'requestAnimationFrame', 'cancelAnimationFrame', 'DOMParser',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:g2';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;
w.scrollTo = () => {};

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`${root}/docs/app.js?v=${V}`);
const { state } = await import(`${root}/docs/core/store.js?v=${V}`);
const router = await import(`${root}/docs/core/router.js?v=${V}`);
const { go } = router;
const { makeNote, makeBlock } = await import(`${root}/docs/notes/note-model.js?v=${V}`);
const { renderStickersRinganHtml } = await import(`${root}/docs/notes/hamoji-ringan.js?v=${V}`);
const { belajarAktif } = await import(`${root}/docs/notes/belajar-jembatan.js?v=${V}`);
const { evaluasiEkspresiAman } = await import(`${root}/docs/notes/editor/hitung-inline.js?v=${V}`);
const {
  muatDataIo, muatFiturLanjutan, muatAlatCerdas, muatStatistik,
  muatFokus, muatAmbience, muatTemplat, muatCariGanti, muatKertas,
} = await import(`${root}/docs/notes/lazy-loader.js?v=${V}`);
const {
  idDaftarNotes, tambahBatasDaftar, setKueriDaftar, LANGKAH_DAFTAR,
} = await import(`${root}/docs/notes/views/list.js?v=${V}`);
const {
  AMBANG_VIRTUAL, hitungJendelaVirtual, perbaruiJendelaVirtual,
} = await import(`${root}/docs/notes/daftar-virtual.js?v=${V}`);
const { mulaiPilih, batalPilih, sedangPilih } = await import(`${root}/docs/notes/pilih.js?v=${V}`);

const klik = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));

/* ════════ 3. VERIFIKASI LAZY-LOADING ON-DEMAND ════════ */
console.log('── 2. Lazy-Loading On-Demand di DOM ──');
{
  ok('2a renderStickersRinganHtml([]) gratis dan mengembalikan string kosong',
    renderStickersRinganHtml([]) === '');
  ok('2b belajarAktif() false tanpa memuat belajar-materi.js', belajarAktif() === false);
  ok('2c hitung-inline evaluasiEkspresiAman bekerja ringan tanpa alat-cerdas.js',
    evaluasiEkspresiAman('12.000 * 3 + 4.000') === 40000);

  /* Buka editor dan klik #hamoji-btn → lazy load hamoji.js & buka panel */
  const n0 = state.notes[0];
  state.openId = n0.id;
  go('editor');
  await sleep(30);
  const hBtn = w.document.getElementById('hamoji-btn');
  klik(hBtn);
  await sleep(120);
  ok('2d klik #hamoji-btn memuat hamoji.js on-demand & membuka panel Hamoji',
    w.document.getElementById('pop').classList.contains('on') &&
    !!w.document.querySelector('#pop .hamoji-panel, #pop [data-hamoji-set-mode]'),
    w.document.getElementById('pop').innerHTML.slice(0, 120));

  /* Navigasi ke rute lazy 'ujian' → muat ujian.js & render layar asli */
  go('ujian');
  await sleep(120);
  ok('2e go("ujian") lazy-load ujian.js & merender layar Persiapan Ujian',
    router.cur === 'ujian' &&
    !w.document.getElementById('wrap').textContent.includes('Memuat persiapan ujian') &&
    /Ruang untuk materi dan soal ujian/i.test(w.document.getElementById('wrap').textContent),
    w.document.getElementById('wrap').textContent.slice(0, 120));

  /* Pengaturan → klik [data-sinkronisasi] lazy-load sinkronisasi-ui.js & buka form */
  go('set');
  await sleep(40);
  klik(w.document.querySelector('[data-sinkronisasi]'));
  await sleep(120);
  ok('2f klik [data-sinkronisasi] lazy-load sinkronisasi-ui.js & membuka form #n6-url',
    !!w.document.getElementById('n6-url'));

  /* Semua loader di lazy-loader.js teruji menghasilkan ekspor sah */
  const [mIo, mFl, mAc, mSt, mFk, mAb, mTp, mCg, mKr] = await Promise.all([
    muatDataIo(), muatFiturLanjutan(), muatAlatCerdas(), muatStatistik(),
    muatFokus(), muatAmbience(), muatTemplat(), muatCariGanti(), muatKertas(),
  ]);
  ok('2g semua lazy loader menghasilkan modul & fungsi ekspor yang valid',
    typeof mIo.cadanganJson === 'function' &&
    typeof mFl.bukaTabelProperti === 'function' &&
    typeof mAc.resetSemuaCentangTodo === 'function' &&
    typeof mSt.bukaStatistik === 'function' &&
    typeof mFk.bukaFokus === 'function' &&
    typeof mAb.bukaAmbience === 'function' &&
    typeof mTp.menuTemplat === 'function' &&
    typeof mCg.bukaCariGanti === 'function' &&
    typeof mKr.bukaDialogKertasCatatan === 'function');
}

/* ════════ 4. WINDOWED VIRTUALIZATION (>120 CATATAN) ════════ */
console.log('── 3. Windowed Virtualization Daftar Catatan Besar ──');
{
  /* Unit test fungsi jendela */
  const j0 = hitungJendelaVirtual(500, 0, 0, 800, 76);
  const jMid = hitungJendelaVirtual(500, 15200, 0, 800, 76);
  ok('3a hitungJendelaVirtual(500) awal memulai di 0 & membatasi node (<70)',
    j0.start === 0 && (j0.end - j0.start) < 70 && j0.padAtas === 0 && j0.padBawah > 0,
    JSON.stringify(j0));
  ok('3b hitungJendelaVirtual(500) pada scrollTop=15200 menggeser start > 150',
    jMid.start > 150 && jMid.end < 300 && jMid.padAtas > 0 && jMid.padBawah > 0,
    JSON.stringify(jMid));

  /* Siapkan 300 catatan nyata di state.notes */
  const now = Date.now();
  state.notes = Array.from({ length: 300 }, (_, i) => {
    const n = makeNote({
      id: 'v-' + String(i).padStart(3, '0'),
      title: `Catatan Virtual #${String(i).padStart(3, '0')}`,
      blocks: [makeBlock({ type: 'paragraph', content: `Isi catatan nomor ${i}` })],
    });
    n.updatedAt = now - i * 1000;
    n.createdAt = now - i * 1000;
    return n;
  });

  setKueriDaftar('');
  go('notes');
  await sleep(30);

  /* Pada 40 item awal (<= AMBANG_VIRTUAL=120), mode normal (non-virtual) */
  ok('3c pada 40 item awal, belum virtual (menjaga kontrak P3a–P3h)',
    !w.document.querySelector('[data-virt-daftar]') &&
    w.document.querySelectorAll('#wrap .srow').length === LANGKAH_DAFTAR);

  /* Naikkan batas sampai 320 (> 120) untuk memicu windowed virtualization pada 300 item */
  for (let i = 0; i < 7; i++) tambahBatasDaftar();
  go('notes', { segar: true });
  await sleep(30);

  const virtCard = w.document.querySelector('[data-virt-daftar]');
  const rowsAwal = w.document.querySelectorAll('#wrap .srow').length;
  ok('3d pada 300 item dimuat (>120), .card-virt aktif & jumlah DOM .srow dibatasi (<80)',
    !!virtCard &&
    Number(virtCard.dataset.virtTotal) === 300 &&
    rowsAwal > 20 && rowsAwal < 80,
    `virt=${!!virtCard} total=${virtCard?.dataset.virtTotal} domRows=${rowsAwal}`);

  ok('3e idDaftarNotes() tetap mengembalikan seluruh 300 id meski DOM divirtualisasi',
    idDaftarNotes().length === 300, String(idDaftarNotes().length));

  /* Simulasikan gulir jauh ke bawah dan perbarui jendela virtual */
  const wrap = w.document.getElementById('wrap');
  wrap.scrollTop = 9500;
  const berubah = perbaruiJendelaVirtual(true);
  const startBaru = Number(virtCard.dataset.virtStart);
  const teksTampil = virtCard.querySelector('.virt-items').textContent;
  ok('3f scrollTop=9500 menggeser jendela virtual (start > 80) & merender catatan sesuai indeks',
    berubah && startBaru > 80 && /Catatan Virtual #1\d\d/.test(teksTampil),
    `berubah=${berubah} start=${startBaru}`);

  /* Mode Pilih banyak tetap menyinkronkan checkbox ketika jendela virtual bergeser */
  mulaiPilih('v-000');
  wrap.scrollTop = 14000;
  perbaruiJendelaVirtual(true);
  const ckDiJendelaBaru = virtCard.querySelectorAll('.virt-items .row .pilih-ck').length;
  ok('3g mode Pilih tetap sinkron saat jendela virtual digulir (event hara:virt-render)',
    sedangPilih() && ckDiJendelaBaru > 10, `ck=${ckDiJendelaBaru}`);
  batalPilih();

  /* Saring cepat ke 1 hasil → virtualisasi lepas bersih, 1 baris normal */
  const qIn = w.document.getElementById('notes-q');
  qIn.value = 'Virtual #250';
  qIn.dispatchEvent(new w.Event('input', { bubbles: true }));
  await sleep(20);
  ok('3h pencarian cepat menyaring ke 1 catatan & melepas virtualisasi bersih',
    !w.document.querySelector('[data-virt-daftar]') &&
    w.document.querySelectorAll('#wrap .srow').length === 1 &&
    w.document.getElementById('notes-body').textContent.includes('Catatan Virtual #250'));
}

console.log(`\nTotal: ${total} · Lulus: ${total - fail} · Gagal: ${fail}`);
if (fail) process.exit(1);
console.log('SEMUA CATATAN GELOMBANG 2 OK');
process.exit(0);
