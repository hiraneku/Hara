/**
 * Uji otomatis Renamer V2 — Fase 2 (Mesin Transformasi & Aturan Generasi Baru):
 *   1. Penomoran Pro: step, Alfabet (A..Z, AA), Romawi (I..X), & resetBy (folder / ext)
 *   2. Ekstraktor Tanggal Cerdas (Smart Date) + format ulang + offset jam
 *   3. Impor Daftar Nama (per baris & CSV map) + Split & Reorder ({1}, {2}, {-1})
 *   4. Transliterasi (Kana→Romaji, Diakritik, Slugify SEO) & Lookup Table
 *   5. Token Metadata Tambahan ({orient}, {megapixel}, {duration}, {folder1}, {folder2}, {sha6}, {rand4})
 *   6. Integrasi DOM Quick Actions & live input pada seluruh 4 aturan baru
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
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;

const routerMod = await muat('docs/core/router.js');
const modelMod = await muat('docs/renamer/model.js');
const engineMod = await muat('docs/renamer/engine.js');
const proMod = await muat('docs/renamer/mesin-pro.js');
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

await tes('1. Penomoran Pro: Alfabet, Romawi, Step, & Reset per Folder / Ekstensi', () => {
  assert.equal(proMod.angkaKeAlfabet(1, true), 'A');
  assert.equal(proMod.angkaKeAlfabet(26, true), 'Z');
  assert.equal(proMod.angkaKeAlfabet(27, true), 'AA');
  assert.equal(proMod.angkaKeRomawi(4, true), 'IV');
  assert.equal(proMod.angkaKeRomawi(14, false), 'xiv');
  assert.equal(proMod.angkaKeRomawi(2026, true), 'MMXXVI');

  // Reset per folder + Romawi + step 1
  const files = [
    modelMod.createRenamerItem({ originalName: 'a.jpg', path: 'Bali' }),
    modelMod.createRenamerItem({ originalName: 'b.jpg', path: 'Bali' }),
    modelMod.createRenamerItem({ originalName: 'c.jpg', path: 'Kyoto' }),
    modelMod.createRenamerItem({ originalName: 'd.jpg', path: 'Kyoto' }),
  ];
  const rFolder = modelMod.createRule(modelMod.RULE_TYPES.NUMBERING, {
    start: 1, step: 1, style: 'roman-upper', resetBy: 'folder', position: 'prefix', prefix: 'Bab_', suffix: '_',
  });
  const resF = engineMod.runPipeline(files, [rFolder]);
  assert.deepEqual(resF.items.map(x => x.newName), [
    'Bab_I_a.jpg', 'Bab_II_b.jpg', 'Bab_I_c.jpg', 'Bab_II_d.jpg',
  ]);

  // Reset per ekstensi + step +5
  const filesExt = [
    modelMod.createRenamerItem({ originalName: 'f1.jpg' }),
    modelMod.createRenamerItem({ originalName: 'f2.jpg' }),
    modelMod.createRenamerItem({ originalName: 's1.mp3' }),
    modelMod.createRenamerItem({ originalName: 's2.mp3' }),
  ];
  const rExt = modelMod.createRule(modelMod.RULE_TYPES.NUMBERING, {
    start: 10, step: 5, digits: 2, style: 'arabic', resetBy: 'ext', position: 'suffix', prefix: '_',
  });
  const resE = engineMod.runPipeline(filesExt, [rExt]);
  assert.deepEqual(resE.items.map(x => x.newName), [
    'f1_10.jpg', 'f2_15.jpg', 's1_10.mp3', 's2_15.mp3',
  ]);
});

await tes('2. Ekstraktor Tanggal Cerdas (Smart Date) + Format Pola + Geser Offset Jam', () => {
  const det1 = proMod.ekstrakTanggalDariNama('IMG_20260412_223000_HDR');
  assert.ok(det1, 'Mendeteksi pola kompak YYYYMMDD_HHmmss');
  assert.equal(proMod.formatTanggalPola(det1.date, 'YYYY-MM-DD_HH-mm', 0), '2026-04-12_22-30');
  assert.equal(proMod.formatTanggalPola(det1.date, 'YYYY-MM-DD_HH-mm', 3), '2026-04-13_01-30', 'Offset +3 jam menyeberangi tengah malam dengan tepat');

  const det2 = proMod.ekstrakTanggalDariNama('Laporan_29-09-2026_Final');
  assert.ok(det2, 'Mendeteksi pola DD-MM-YYYY');
  assert.equal(proMod.formatTanggalPola(det2.date, 'DD MMM YYYY'), '29 Sep 2026');

  const files = [
    modelMod.createRenamerItem({ originalName: 'IMG_20260412_153045.jpg' }),
    modelMod.createRenamerItem({ originalName: 'WA-20260412-Foto.jpg' }),
  ];
  const rDate = modelMod.createRule(modelMod.RULE_TYPES.SMART_DATE, {
    source: 'filename', format: 'YYYY-MM-DD', offsetHours: 0, position: 'replace-detected',
  });
  const res = engineMod.runPipeline(files, [rDate]);
  assert.equal(res.items[0].newName, 'IMG_2026-04-12.jpg');
  assert.equal(res.items[1].newName, 'WA-2026-04-12-Foto.jpg');
});

await tes('3. Impor Daftar Nama (per baris & CSV map) + Split & Reorder Fragmen', () => {
  const files = [
    modelMod.createRenamerItem({ originalName: 'ep1.mkv' }),
    modelMod.createRenamerItem({ originalName: 'ep2.mkv' }),
  ];
  const rList = modelMod.createRule(modelMod.RULE_TYPES.LIST_RENAME, {
    mode: 'replace',
    listText: '01 - Awal Perjalanan\n02 - Kota Hujan',
  });
  const resList = engineMod.runPipeline(files, [rList]);
  assert.deepEqual(resList.items.map(x => x.newName), ['01 - Awal Perjalanan.mkv', '02 - Kota Hujan.mkv']);

  const rCsv = modelMod.createRule(modelMod.RULE_TYPES.LIST_RENAME, {
    mode: 'csv-map',
    listText: 'ep2.mkv,Bonus_Episode.mkv\nep1,Pilot',
  });
  const resCsv = engineMod.runPipeline(files, [rCsv]);
  assert.deepEqual(resCsv.items.map(x => x.newName), ['Pilot.mkv', 'Bonus_Episode.mkv']);

  // Split & Reorder dengan indeks positif & negatif ({-1})
  const fSplit = [
    modelMod.createRenamerItem({ originalName: 'NIKI - 2022 - Backburner.mp3' }),
  ];
  const rSplit = modelMod.createRule(modelMod.RULE_TYPES.SPLIT_REORDER, {
    delimiter: '-', template: '{2} - {1} - {-1}',
  });
  const resSplit = engineMod.runPipeline(fSplit, [rSplit]);
  assert.equal(resSplit.items[0].newName, '2022 - NIKI - Backburner.mp3');
});

await tes('4. Transliterasi (Kana→Romaji, Diakritik, Slugify SEO) & Lookup Table Massal', () => {
  assert.equal(proMod.transliterasiRomaji('サクラ_きょうと'), 'sakura_kyouto');
  assert.equal(proMod.buatSlugPro('Café Über Ñoño & サクラ 2026!'), 'cafe-uber-nono-sakura-2026');

  const files = [
    modelMod.createRenamerItem({ originalName: 'IMG_JKT_Café_サクラ.jpg' }),
  ];
  const rLookup = modelMod.createRule(modelMod.RULE_TYPES.TRANSLITERATE, {
    mode: 'lookup', tableText: 'IMG = Foto\nJKT = Jakarta',
  });
  const rSlug = modelMod.createRule(modelMod.RULE_TYPES.TRANSLITERATE, {
    mode: 'slug', separator: '-',
  });
  const res = engineMod.runPipeline(files, [rLookup, rSlug]);
  assert.equal(res.items[0].newName, 'foto-jakarta-cafe-sakura.jpg');
});

await tes('5. Token Metadata Tambahan ({orient}, {megapixel}, {duration}, {folder1}, {folder2}, {sha6}, {rand4})', () => {
  const out = engineMod.parseTokens('{folder2}_{folder1}_{orient}_{megapixel}_{duration}_{sha6}_{rand4}', {
    name: 'sunset',
    ext: '.jpg',
    index: 0,
    count: 1,
    size: 4096,
    lastModified: 1700000000000,
    path: 'Liburan/2026/Kyoto',
    meta: {
      exif: { width: 4000, height: 3000 },
      id3: { duration: 222 },
    },
  });
  const parts = out.split('_');
  assert.equal(parts[0], '2026', '{folder2}');
  assert.equal(parts[1], 'Kyoto', '{folder1}');
  assert.equal(parts[2], 'landscape', '{orient}');
  assert.equal(parts[3], '12.0MP', '{megapixel}');
  assert.equal(parts[4], '3m42s', '{duration}');
  assert.match(parts[5], /^[0-9a-f]{6}$/, '{sha6} 6 karakter hex');
  assert.match(parts[6], /^[0-9a-z]{4}$/, '{rand4} 4 karakter alfanumerik');
});

await tes('6. UI DOM: Quick Actions 4 Aturan Baru, Preset Format Tanggal & Sisip Fragmen Live', () => {
  renamerMod.muatBerkasDemo();
  renamerMod.renamerState.rules = [];
  renamerMod.renderRenamerScreen();

  // Tambah SMART_DATE via Quick Action & klik chip format DD-MM-YYYY
  document.querySelector('[data-rn-quick="smart-date"]')?.click();
  const rDate = renamerMod.renamerState.rules[0];
  assert.equal(rDate.type, modelMod.RULE_TYPES.SMART_DATE);
  document.querySelector(`[data-rn-set-fmt="DD-MM-YYYY"][data-rn-target-rule="${rDate.id}"]`)?.click();
  assert.equal(rDate.params.format, 'DD-MM-YYYY');

  // Tambah SPLIT_REORDER & klik chip fragmen {-1}
  document.querySelector('[data-rn-quick="split-reorder"]')?.click();
  const rSplit = renamerMod.renamerState.rules[1];
  assert.equal(rSplit.type, modelMod.RULE_TYPES.SPLIT_REORDER);
  document.querySelector(`[data-rn-insert-frag="{-1}"][data-rn-target-rule="${rSplit.id}"]`)?.click();
  assert.ok(rSplit.params.template.includes('{-1}'), 'Chip fragmen {-1} tersisip ke templat');

  // Tambah LIST_RENAME & TRANSLITERATE via Quick Action
  document.querySelector('[data-rn-quick="list-rename"]')?.click();
  document.querySelector('[data-rn-quick="transliterate"]')?.click();
  assert.equal(renamerMod.renamerState.rules.length, 4);
  assert.ok(document.querySelector('textarea[data-rn-param="listText"]'), 'Textarea Daftar Nama hadir');
});

console.log(`\nHasil uji Renamer V2 — Fase 2: ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
