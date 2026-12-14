/**
 * Pengujian Otomatis — Renamer V2 Fase 3 + Bug Fixes & Performa:
 * Auto-Organize Subfolder, Pohon Folder, Fix ILLEGAL_CHARS_REGEX lastIndex,
 * 3 Strategi Konflik Baru, Validasi Panjang Jalur, Ekspor Skrip (.sh/.ps1/.bat/.csv/.json),
 * Progressive Windowing & JSDOM E2E (Pohon, Konflik 1-Ketuk, Skrip, Undo Multi-Langkah).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const idxSrc = fs.readFileSync(new URL('../../docs/renamer/index.js', import.meta.url), 'utf8');
const vMatch = idxSrc.match(/\?v=([0-9]+)/);
const v = vMatch ? `?v=${vMatch[1]}` : '';

const { sanitasiJalurFolder, bangunPohonFolder, buatSkripRename } = await import(`../../docs/renamer/organisasi.js${v}`);
const { runPipeline } = await import(`../../docs/renamer/engine.js${v}`);
const { FILE_STATUS, RULE_TYPES, createRenamerItem, createRule } = await import(`../../docs/renamer/model.js${v}`);
const createFileItem = (opts) => createRenamerItem({ ...opts, meta: opts.metadata || opts.meta || {} });

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  ✓ ${nama}`);
  lulus++;
}

console.log('=== Uji Renamer V2 — Fase 3 (Auto-Organize, Konflik Pro, Skrip, Bug Fix & Perf) ===');

await uji('1. sanitasiJalurFolder mencegah path traversal (..) & membersihkan karakter ilegal OS', () => {
  assert.equal(sanitasiJalurFolder('2026/08'), '2026/08');
  assert.equal(sanitasiJalurFolder('../../etc/passwd'), 'etc/passwd');
  assert.equal(sanitasiJalurFolder('Foto: Liburan*/2026?\\08/'), 'Foto_ Liburan_/2026_/08');
  assert.equal(sanitasiJalurFolder('   / /  '), '');
});

await uji('2. Fix bug /g ILLEGAL_CHARS_REGEX.lastIndex — 5 berkas berkarakter ilegal semua terdeteksi INVALID', () => {
  const berkas = [
    createFileItem({ id: 'i1', originalName: 'foto<1>.jpg' }),
    createFileItem({ id: 'i2', originalName: 'foto<2>.jpg' }),
    createFileItem({ id: 'i3', originalName: 'foto:3.jpg' }),
    createFileItem({ id: 'i4', originalName: 'foto*4.jpg' }),
    createFileItem({ id: 'i5', originalName: 'foto?5.jpg' }),
  ];
  const res = runPipeline(berkas, [], { collisionStrategy: 'warn' });
  assert.equal(res.invalidCount, 5, 'Semua 5 berkas ilegal harus INVALID tanpa berselang-seling!');
  for (const it of res.items) {
    assert.equal(it.status, FILE_STATUS.INVALID);
  }
});

await uji('3. Auto-Organize Subfolder dinamis + bangunPohonFolder + validasi panjang jalur >200/>255', () => {
  const f1 = createFileItem({
    id: 'o1',
    originalName: 'IMG_01.jpg',
    lastModified: new Date(2026, 7, 15).getTime(),
    metadata: { exif: { dateTaken: new Date(2026, 7, 15).getTime(), model: 'Sony A7C' } },
  });
  const f2 = createFileItem({
    id: 'o2',
    originalName: 'IMG_02.jpg',
    lastModified: new Date(2026, 8, 1).getTime(),
    metadata: { exif: { dateTaken: new Date(2026, 8, 1).getTime(), model: 'Fujifilm X100V' } },
  });
  const res = runPipeline([f1, f2], [], { folderPattern: '{year}/{month}/{camera}' });
  assert.equal(res.items[0].targetFolder, '2026/08/Sony_A7C');
  assert.equal(res.items[0].fullTargetPath, '2026/08/Sony_A7C/IMG_01.jpg');
  assert.equal(res.items[0].status, FILE_STATUS.OK);
  assert.equal(res.changedCount, 2);

  const pohon = bangunPohonFolder(res.items);
  assert.equal(pohon.length, 2);
  assert.equal(pohon[0].folder, '2026/08/Sony_A7C');

  // Validasi >200 warning & >255 invalid
  const nama210 = 'a'.repeat(208) + '.jpg';
  const nama260 = 'b'.repeat(258) + '.jpg';
  const resLen = runPipeline([
    createFileItem({ id: 'l1', originalName: nama210 }),
    createFileItem({ id: 'l2', originalName: nama260 }),
  ], []);
  assert.ok(resLen.items[0].pathWarning, 'Jalur >200 harus memberi pathWarning');
  assert.equal(resLen.items[1].status, FILE_STATUS.INVALID, 'Jalur >255 harus INVALID');
});

await uji('4. 3 Strategi Konflik Baru (auto-pad-3, auto-date-suffix, skip-conflict) + conflictGroups', () => {
  const mk = () => [
    createFileItem({ id: 'c1', originalName: 'a.jpg', lastModified: new Date(2026, 4, 10).getTime() }),
    createFileItem({ id: 'c2', originalName: 'b.jpg', lastModified: new Date(2026, 4, 10).getTime() }),
    createFileItem({ id: 'c3', originalName: 'c.jpg', lastModified: new Date(2026, 4, 10).getTime() }),
  ];
  const ruleSama = [createRule(RULE_TYPES.TOKEN, { pattern: 'Sama' })];

  const rWarn = runPipeline(mk(), ruleSama, { collisionStrategy: 'warn' });
  assert.equal(rWarn.conflictCount, 3);
  assert.equal(rWarn.conflictGroups.length, 1);
  assert.equal(rWarn.conflictGroups[0].items.length, 3);

  const rPad3 = runPipeline(mk(), ruleSama, { collisionStrategy: 'auto-pad-3' });
  assert.equal(rPad3.conflictCount, 0);
  assert.deepEqual(rPad3.items.map(i => i.newName), ['Sama.jpg', 'Sama_001.jpg', 'Sama_002.jpg']);

  const rDate = runPipeline(mk(), ruleSama, { collisionStrategy: 'auto-date-suffix' });
  assert.equal(rDate.conflictCount, 0);
  assert.equal(rDate.items[0].newName, 'Sama.jpg');
  assert.equal(rDate.items[1].newName, 'Sama_20260510.jpg');
  assert.equal(rDate.items[2].newName, 'Sama_20260510_2.jpg');

  const rSkip = runPipeline(mk(), ruleSama, { collisionStrategy: 'skip-conflict' });
  assert.equal(rSkip.conflictCount, 0);
  assert.equal(rSkip.items[0].status, FILE_STATUS.OK);
  assert.equal(rSkip.items[1].status, FILE_STATUS.SKIPPED);
  assert.equal(rSkip.items[2].status, FILE_STATUS.SKIPPED);
});

await uji('5. Generator Skrip Shell (.sh, .ps1, .bat) & Peta (.csv, .json) dengan dukungan subfolder', () => {
  const f1 = createFileItem({ id: 's1', originalName: "foto's 1.jpg", lastModified: new Date(2026, 0, 5).getTime() });
  const res = runPipeline([f1], [createRule(RULE_TYPES.INSERT, { text: 'OK_', position: 'prefix' })], { folderPattern: '{year}/{month}' });

  const sh = buatSkripRename(res.items, 'sh');
  assert.equal(sh.jumlahAksi, 1);
  assert.ok(sh.konten.includes('mkdir -p --'));
  assert.ok(sh.konten.includes('2026/01/OK_foto'));

  const ps1 = buatSkripRename(res.items, 'ps1');
  assert.ok(ps1.konten.includes('New-Item -ItemType Directory'));
  assert.ok(ps1.konten.includes('Move-Item -LiteralPath'));

  const bat = buatSkripRename(res.items, 'bat');
  assert.ok(bat.konten.includes('if not exist'));
  assert.ok(bat.konten.includes('move /Y'));

  const csv = buatSkripRename(res.items, 'csv');
  assert.ok(csv.konten.includes('status,asal,tujuan,folder_tujuan'));

  const js = buatSkripRename(res.items, 'json');
  const parsed = JSON.parse(js.konten);
  assert.equal(parsed.jumlahAksi, 1);
  assert.equal(parsed.perubahan[0].tujuan, "2026/01/OK_foto's 1.jpg");
});

await uji('6. JSDOM E2E — Auto-Organize 1-Ketuk, Pohon Folder, Konflik 1-Ketuk, Load More & Dialog Skrip', async () => {
  const rawHtml = fs.readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const dom = new JSDOM(rawHtml, { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Element = dom.window.Element;
  globalThis.Node = dom.window.Node;
  globalThis.Event = dom.window.Event;
  globalThis.CustomEvent = dom.window.CustomEvent;
  globalThis.localStorage = dom.window.localStorage;
  globalThis.URL = dom.window.URL;
  globalThis.Blob = dom.window.Blob;
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });

  const renamerMod = await import(`../../docs/renamer/index.js${v}`);
  const routerMod = await import(`../../docs/core/router.js${v}`);

  renamerMod.renamerModule.init();
  routerMod.go('renamer');

  // Muat contoh demo
  renamerMod.muatBerkasDemo();
  // Terapkan preset folder {year}/{month}
  const presetBtn = document.querySelector('[data-rn-folder-preset="{year}/{month}"]');
  assert.ok(presetBtn, 'Preset folder {year}/{month} harus ada');
  presetBtn.click();
  assert.ok(document.querySelector('.rn-folder-pill'), 'Chip subfolder tujuan harus tampil di daftar');

  // Beralih ke Mode Pohon Folder
  document.querySelector('[data-rn-pmode="tree"]').click();
  assert.ok(document.querySelector('.rn-tree-group'), 'Grup Pohon Folder harus dirender');

  // Buka Dialog Ekspor Skrip & ganti tab ke PowerShell
  document.querySelector('[data-rn-act="export-script"]').click();
  const pre = document.getElementById('rn-script-preview');
  assert.ok(pre && pre.textContent.includes('#!/usr/bin/env bash'), 'Dialog skrip default menampilkan Bash');
  document.querySelector('[data-rn-script-fmt="ps1"]').click();
  assert.ok(document.getElementById('rn-script-preview').textContent.includes('Move-Item'), 'Tab PowerShell berjalan live');

  // Panel Konflik 1-Ketuk Fix
  document.querySelector('[data-rn-pmode="list"]').click();
  renamerMod.renamerState.rules = [createRule(RULE_TYPES.TOKEN, { pattern: 'Bentrok' })];
  renamerMod.renamerState.collisionStrategy = 'warn';
  renamerMod.renderRenamerScreen();
  const fixBtn = document.querySelector('[data-rn-fix-conflict="auto-pad-3"]');
  assert.ok(fixBtn, 'Panel Konflik harus menawarkan tombol 1-ketuk Padding _001');
  fixBtn.click();
  assert.equal(renamerMod.renamerState.collisionStrategy, 'auto-pad-3');
  assert.equal(document.querySelector('.rn-conflict-panel'), null, 'Panel Konflik langsung bersih setelah 1-ketuk fix');

  // Progressive Windowing (150 berkas -> hanya 120 dirender + tombol Muat Lebih Banyak)
  renamerMod.renamerState.files = Array.from({ length: 150 }, (_, idx) =>
    createFileItem({ id: `w${idx}`, originalName: `batch_${idx}.jpg` })
  );
  renamerMod.renamerState.visibleLimit = 120;
  renamerMod.renderRenamerScreen();
  assert.equal(document.querySelectorAll('.rn-file-card').length, 120, 'Hanya 120 baris awal dirender');
  const loadMore = document.querySelector('[data-rn-act="load-more"]');
  assert.ok(loadMore, 'Tombol Load More harus tampil untuk sisa 30 berkas');
  loadMore.click();
  assert.equal(document.querySelectorAll('.rn-file-card').length, 150, 'Semua 150 berkas tampil setelah klik Load More');
});

console.log(`\n✓ Semua ${lulus} pengujian Renamer V2 Fase 3 LULUS!`);
