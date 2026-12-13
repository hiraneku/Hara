/**
 * Uji otomatis Renamer V2 — Fase 1 (Studio Pengolah Nama):
 *   1. Mesin Character-Level Diff (LCS), kategoriBerkas, ringkasAturan, & hitungDampakAturan
 *   2. Engine Seleksi Berkas (SKIPPED + penomoran tanpa bolong) & Inline Manual Override + validasi OS
 *   3. Revamp UI DOM: Split Workspace, Sticky Live Sample Banner, Toolbar Alat Cerdas, Quick Actions,
 *      Accordion, Duplikat, Drag-to-Reorder (Aturan & Berkas), Filter Ekstensi, & Inline Manual Override
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/renamer/index.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const html = readFileSync(resolve(ROOT, 'docs/index.html'), 'utf8')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const dom = new JSDOM(html, { url: 'https://hara.local/' });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;

const routerMod = await muat('docs/core/router.js');
const modelMod = await muat('docs/renamer/model.js');
const engineMod = await muat('docs/renamer/engine.js');
const diffMod = await muat('docs/renamer/diff-nama.js');
const renamerMod = await muat('docs/renamer/index.js');

renamerMod.renamerModule.init();
routerMod.go('renamer');

let lolos = 0;
let gagal = 0;
async function tes(nama, fn) {
  try {
    await fn();
    lolos++;
    console.log(`  OK  ${nama}`);
  } catch (e) {
    gagal++;
    console.error(`  FAIL ${nama}:`, e?.stack || e);
  }
}

await tes('1. Mesin Character-Level Diff, Kategori Berkas, & Ringkasan Aturan', () => {
  const sama = diffMod.hitungDiffNama('foto.jpg', 'foto.jpg');
  assert.equal(sama.berubah, false);

  const d = diffMod.hitungDiffNama('IMG_2026_01.JPG', 'Foto_2026_01.jpg');
  assert.equal(d.berubah, true);
  assert.ok(d.lamaSegs.some(s => s.jenis === 'hapus' && s.teks.includes('IMG')));
  assert.ok(d.baruSegs.some(s => s.jenis === 'tambah' && s.teks.includes('Foto')));

  const html = diffMod.renderDiffHtml('a<b>.txt', 'a<c>.txt', s => s.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  assert.ok(html.lamaHtml.includes('<del class="rn-diff-del">b</del>'));
  assert.ok(html.baruHtml.includes('<ins class="rn-diff-add">c</ins>'));
  assert.ok(!html.lamaHtml.includes('<b>'), 'HTML ter-escape aman');

  assert.equal(diffMod.kategoriBerkas('liburan.JPEG').kat, 'foto');
  assert.equal(diffMod.kategoriBerkas('lagu.flac').kat, 'audio');
  assert.equal(diffMod.kategoriBerkas('catatan.md').kat, 'catatan');
  assert.equal(diffMod.kategoriBerkas('arsip.zip').kat, 'arsip');

  const r1 = modelMod.createRule(modelMod.RULE_TYPES.REPLACE, { find: 'IMG_', replaceWith: 'Liburan_' });
  assert.equal(diffMod.ringkasAturan(r1), '"IMG_" → "Liburan_"');
});

await tes('2. Engine Seleksi Berkas (SKIPPED + penomoran tanpa bolong) & Manual Override + Validasi', () => {
  const files = [
    modelMod.createRenamerItem({ originalName: 'a.jpg', selected: true }),
    modelMod.createRenamerItem({ originalName: 'b.jpg', selected: false }),
    modelMod.createRenamerItem({ originalName: 'c.jpg', selected: true }),
    modelMod.createRenamerItem({ originalName: 'd.jpg', selected: true, manualName: 'Sampul_Utama.jpg' }),
  ];
  const rules = [
    modelMod.createRule(modelMod.RULE_TYPES.NUMBERING, { start: 1, digits: 2, position: 'prefix', prefix: '', suffix: '_' }),
  ];

  const res = engineMod.runPipeline(files, rules);
  assert.equal(res.skippedCount, 1, '1 berkas dilewati');
  assert.equal(res.selectedCount, 3, '3 berkas dipilih');
  assert.equal(res.manualCount, 1, '1 berkas override manual');

  assert.equal(res.items[0].newName, '01_a.jpg');
  assert.equal(res.items[1].status, modelMod.FILE_STATUS.SKIPPED);
  assert.equal(res.items[1].newName, 'b.jpg', 'Berkas skipped tidak berubah');
  assert.equal(res.items[2].newName, '02_c.jpg', 'Penomoran tidak bolong meski berkas ke-2 dilewati');
  assert.equal(res.items[3].newName, 'Sampul_Utama.jpg', 'Override manual menang atas pipeline');
  assert.equal(res.items[3].isManual, true);

  // Override manual dengan karakter terlarang OS harus tetap tertangkap INVALID!
  const invalidFiles = [
    modelMod.createRenamerItem({ originalName: 'x.jpg', manualName: 'bad:name?.jpg' }),
  ];
  const resInv = engineMod.runPipeline(invalidFiles, []);
  assert.equal(resInv.invalidCount, 1, 'Override manual tetap divalidasi karakter terlarang OS');
  assert.equal(resInv.hasErrors, true);
});

await tes('3. Revamp UI: Toolbar Alat Cerdas, Sticky Sample Banner, Quick Actions, Accordion, Duplikat & Drag-to-Reorder', () => {
  renamerMod.muatBerkasDemo();

  // Pastikan seluruh 6 tombol Alat Cerdas tampil di layar
  for (const act of ['tool-flashfill', 'tool-regex', 'tool-conditions', 'tool-duplicates', 'tool-export-recipe', 'tool-import-recipe']) {
    assert.ok(document.querySelector(`[data-rn-act="${act}"]`), `Tombol alat ${act} tampil`);
  }

  // Sticky Live Sample Banner & Character Diff hadir
  const sampleBar = document.getElementById('rn-sample-bar');
  assert.ok(sampleBar, 'Sticky Live Sample Banner hadir');
  assert.ok(sampleBar.querySelector('.rn-diff-del, .rn-diff-add'), 'Banner menampilkan diff karakter');

  // Chip filter ekstensi dinamis muncul (demo punya .jpg, .mp3, .docx, .png)
  assert.ok(document.querySelector('[data-rn-ext="mp3"]'), 'Filter ekstensi .mp3 tampil');
  document.querySelector('[data-rn-ext="mp3"]')?.click();
  assert.equal(document.querySelectorAll('.rn-file-card').length, 2, 'Filter .mp3 menyaring tepat 2 berkas');
  document.querySelector('[data-rn-ext="all"]')?.click();
  assert.equal(document.querySelectorAll('.rn-file-card').length, 6, 'Kembali ke semua 6 berkas');

  // Quick Action 1-ketuk menambah aturan Penomoran
  const jmlAwal = renamerMod.renamerState.rules.length;
  document.querySelector('[data-rn-quick="numbering"]')?.click();
  assert.equal(renamerMod.renamerState.rules.length, jmlAwal + 1, 'Quick Action menambah aturan 1-ketuk');

  // Lipat/Buka Accordion & Duplikat Aturan
  const rPertama = renamerMod.renamerState.rules[0].id;
  document.querySelector(`[data-rn-act="toggle-collapse"][data-rn-id="${rPertama}"]`)?.click();
  assert.ok(document.querySelector(`[data-rule-card="${rPertama}"]`)?.classList.contains('is-collapsed'), 'Kartu aturan terlipat');

  document.querySelector(`[data-rn-act="dup-rule"][data-rn-id="${rPertama}"]`)?.click();
  assert.equal(renamerMod.renamerState.rules.length, jmlAwal + 2, 'Duplikat aturan bekerja');

  // Drag-to-Reorder Aturan: seret aturan terakhir ke posisi pertama
  const rAkhir = renamerMod.renamerState.rules[renamerMod.renamerState.rules.length - 1].id;
  const rowAkhir = document.querySelector(`[data-rn-rrow="${rAkhir}"]`);
  const rowPertama = document.querySelector(`[data-rn-rrow="${rPertama}"]`);
  rowAkhir.dispatchEvent(new dom.window.Event('dragstart', { bubbles: true }));
  rowPertama.dispatchEvent(new dom.window.Event('dragover', { bubbles: true, cancelable: true }));
  rowPertama.dispatchEvent(new dom.window.Event('drop', { bubbles: true, cancelable: true }));
  rowAkhir.dispatchEvent(new dom.window.Event('dragend', { bubbles: true }));
  assert.equal(renamerMod.renamerState.rules[0].id, rAkhir, 'Drag-to-Reorder memindahkan aturan ke posisi #1');
});

await tes('4. Seleksi Berkas, Drag-to-Reorder Berkas, Mobile Tab, & Inline Manual Override di DOM', () => {
  // Uji Segmented Tab Mobile
  document.querySelector('[data-rn-mtab="preview"]')?.click();
  assert.equal(document.querySelector('.rn-workspace')?.dataset.rnMtabActive, 'preview', 'Tab mobile beralih ke Pratinjau');

  // Uji toggle checkbox berkas -> jadi SKIPPED
  const fId0 = renamerMod.renamerState.files[0].id;
  const chk0 = document.querySelector(`[data-rn-act="toggle-file"][data-rn-id="${fId0}"]`);
  chk0.checked = false;
  chk0.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(renamerMod.renamerState.files[0].selected, false, 'Berkas berhasil di-uncheck');
  assert.ok(document.querySelector(`[data-rn-frow="${fId0}"]`)?.classList.contains('is-skipped'), 'Kartu berkas tampil skipped');

  // Pilih Semua memulihkan
  document.querySelector('[data-rn-act="select-all"]')?.click();
  assert.equal(renamerMod.renamerState.files[0].selected, true);

  // Uji Inline Manual Override (edit -> simpan -> lencana Manual -> reset otomatis)
  document.querySelector(`[data-rn-act="edit-manual"][data-rn-id="${fId0}"]`)?.click();
  const mIn = document.querySelector(`[data-rn-manual-in="${fId0}"]`);
  assert.ok(mIn, 'Input manual override muncul');
  mIn.value = 'Foto_Spesial_Hara.jpg';
  document.querySelector(`[data-rn-act="save-manual"][data-rn-id="${fId0}"]`)?.click();
  assert.equal(renamerMod.renamerState.files[0].manualName, 'Foto_Spesial_Hara.jpg');
  assert.ok(document.querySelector(`[data-rn-frow="${fId0}"] .rn-manual-tag`), 'Lencana Manual tampil');

  document.querySelector(`[data-rn-act="clear-manual"][data-rn-id="${fId0}"]`)?.click();
  assert.equal(renamerMod.renamerState.files[0].manualName, '', 'Tombol reset mengembalikan ke otomatis');

  // Uji Drag-to-Reorder Berkas: seret berkas ke-3 ke posisi #1
  const fId2 = renamerMod.renamerState.files[2].id;
  const fRow2 = document.querySelector(`[data-rn-frow="${fId2}"]`);
  const fRow0 = document.querySelector(`[data-rn-frow="${fId0}"]`);
  fRow2.dispatchEvent(new dom.window.Event('dragstart', { bubbles: true }));
  fRow0.dispatchEvent(new dom.window.Event('dragover', { bubbles: true, cancelable: true }));
  fRow0.dispatchEvent(new dom.window.Event('drop', { bubbles: true, cancelable: true }));
  fRow2.dispatchEvent(new dom.window.Event('dragend', { bubbles: true }));
  assert.equal(renamerMod.renamerState.files[0].id, fId2, 'Drag-to-Reorder berkas memindahkan urutan berkas');
});

console.log(`\nHasil uji Renamer V2 — Fase 1: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
