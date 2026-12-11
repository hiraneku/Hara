/**
 * Uji otomatis Catatan Gelombang 7 (Final / Penutup Roadmap Notes V2):
 *  7.1 Aksesibilitas & regresi K19 Tabel Properti (sr-only sinkron + inline edit)
 *  7.2 Pemecahan 2 monolit terakhir (hamoji-roda.js & pdf/penampil-anotasi.js)
 *      + jaminan 0 berkas > 1.000 LOC di seluruh docs/notes/
 *  7.3 Audit integritas rilis penuh:
 *      - 0 broken relative imports di seluruh berkas JS docs/
 *      - keseragaman cap ?v= pada impor internal docs/
 *      - pemakaian bacaGulir() tunggal di hamoji.js & belajar-materi.js
 *      - kelengkapan konfigurasi Android (AndroidManifest.xml, MainActivity.java, capacitor.config.json)
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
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
const vMatch = appSrc.match(/\?v=(\d+)/);
const ver = vMatch ? vMatch[1] : '';
const qv = ver ? `?v=${ver}` : '';
const imp = rel => import(`file://${resolve(root, rel)}${qv}`);

function jalanDir(dir) {
  const hasil = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory() && e.name !== 'vendor') hasil.push(...jalanDir(p));
    else if (e.name.endsWith('.js')) hasil.push(p);
  }
  return hasil;
}

/* ════════ 7.1 AKSESIBILITAS & K19 TABEL PROPERTI ════════ */
console.log('— 7.1 Aksesibilitas & regresi K19 Tabel Properti —');
{
  const { state } = await imp('core/store.js');
  const { makeNote } = await imp('notes/note-model.js');
  const { bukaTabelProperti } = await imp('notes/fitur-lanjutan-ui.js');

  state.notes = [
    makeNote({ title: 'Novel', props: [{ k: 'Status', v: 'Dibaca' }] }),
    makeNote({ title: 'Film', props: [{ k: 'Status', v: 'Ditonton' }] }),
  ];
  bukaTabelProperti('tabel');
  const pop = document.getElementById('pop');
  cek('7.1a textContent tabel properti memuat nilai properti (.sr-only aksesibel)',
    pop.textContent.includes('Dibaca') && pop.textContent.includes('Ditonton'));

  const inp = pop.querySelector('input[data-prop-inline-k="Status"]');
  inp.value = 'Selesai';
  inp.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  cek('7.1b sunting inline memperbarui model sekaligus teks .sr-only',
    state.notes[0].props.find(p => p.k === 'Status')?.v === 'Selesai' &&
    inp.parentElement.querySelector('.sr-only')?.textContent === 'Selesai');
}

/* ════════ 7.2 SUB-1000 LOC & MODUL EKSTRAKSI AKHIR ════════ */
console.log('— 7.2 Pemecahan 2 monolit terakhir & batas < 1.000 LOC —');
{
  cek('7.2a hamoji-roda.js & pdf/penampil-anotasi.js tersedia di docs/notes/',
    existsSync(resolve(root, 'notes/hamoji-roda.js')) &&
    existsSync(resolve(root, 'notes/pdf/penampil-anotasi.js')));

  const roda = await imp('notes/hamoji-roda.js');
  cek('7.2b hamoji-roda.js mengekspor hCakramRoda, hRodaGambar, pasangRodaHamoji',
    typeof roda.hCakramRoda === 'function' &&
    typeof roda.hRodaGambar === 'function' &&
    typeof roda.pasangRodaHamoji === 'function');

  const anot = await imp('notes/pdf/penampil-anotasi.js');
  cek('7.2c penampil-anotasi.js mengekspor buatLapisanAnot, eksporAnot, namaEkspor',
    typeof anot.buatLapisanAnot === 'function' &&
    typeof anot.eksporAnot === 'function' &&
    anot.namaEkspor('Laporan.pdf') === 'Laporan-anotasi.pdf');

  const noteFiles = jalanDir(resolve(root, 'notes'));
  const melampaui = noteFiles
    .map(f => ({ f, lines: readFileSync(f, 'utf8').split('\n').length }))
    .filter(x => x.lines > 1000);
  cek('7.2d 0 berkas melebihi 1.000 LOC di seluruh docs/notes/',
    melampaui.length === 0,
    melampaui.map(x => `${x.f}:${x.lines}`).join(', '));
}

/* ════════ 7.3 AUDIT INTEGRITAS RILIS PENUH ════════ */
console.log('— 7.3 Audit integritas rilis penuh (import, versi, scroll, Android) —');
{
  const semuaJs = jalanDir(root);
  const rusak = [];
  const versiBeda = [];
  for (const f of semuaJs) {
    /* Hapus komentar blok & baris sebelum memindai statement import */
    const src = readFileSync(f, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    const re = /(?:from|import\s*\()\s*['"](\.[^'"?#]+)(\?v=(\d+))?['"]/g;
    let m;
    while ((m = re.exec(src))) {
      const target = resolve(dirname(f), m[1]);
      if (!existsSync(target)) rusak.push(`${f} -> ${m[1]}`);
      if (m[3] && ver && m[3] !== ver) versiBeda.push(`${f} -> ${m[3]} (!= ${ver})`);
    }
  }
  cek(`7.3a 0 broken relative imports di seluruh ${semuaJs.length} berkas JS docs/`,
    rusak.length === 0, rusak.join('; '));
  cek(`7.3b seluruh cap ?v= seragam (${ver}) di seluruh docs/`,
    versiBeda.length === 0, versiBeda.slice(0, 5).join('; '));

  const hamojiSrc = readFileSync(resolve(root, 'notes/hamoji.js'), 'utf8');
  const belajarSrc = readFileSync(resolve(root, 'notes/belajar-materi.js'), 'utf8');
  cek('7.3c hamoji.js & belajar-materi.js menggunakan bacaGulir() tunggal dari core/scroll.js',
    hamojiSrc.includes('bacaGulir()') && belajarSrc.includes('bacaGulir()'));

  const manifestOk = existsSync(resolve(process.cwd(), 'android/app/src/main/AndroidManifest.xml'));
  const mainActOk = existsSync(resolve(process.cwd(), 'android/app/src/main/java/id/hara/app/MainActivity.java'));
  const capCfgOk = existsSync(resolve(process.cwd(), 'capacitor.config.json'));
  const roadmapOk = readFileSync(resolve(root, 'notes/ROADMAP-CATATAN-V2.md'), 'utf8').includes('Gelombang 7');
  cek('7.3d berkas Android Capacitor & penutup ROADMAP-CATATAN-V2.md lengkap',
    manifestOk && mainActOk && capCfgOk && roadmapOk);
}

console.log(`\nRingkasan Gelombang 7 (Final): ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
