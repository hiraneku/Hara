/* Uji Regresi Catatan V3 Bagian 6 (C3.31–C3.36):
   - C3.31: Pemindai Dokumen Multi-Halaman (PDF 1.4 offline valid + ekstraksi struk)
   - C3.32: Audio Bookmark, Bab Rekaman & Pencarian dalam Suara (hormat privasi kunci)
   - C3.33: Publikasi & Ekspor Pro (HTML Mandiri, EPUB 3, DOCX OOXML, Kartu Kutipan SVG)
   - C3.34: Impor Obsidian Vault (.zip) & Evernote (.enex)
   - C3.35: Soundtrack Catatan (Integrasi Musik Hara)
   - C3.36: Android Quick-Capture Widget & Quick Settings Tile + PWA deep-link */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = process.cwd();
const appJs = fs.readFileSync(path.join(ROOT, 'docs/app.js'), 'utf8');
const VER = (/\?v=([0-9a-zA-Z_-]+)/.exec(appJs) || ['', ''])[1];
const qv = VER ? `?v=${VER}` : '';
const mod = rel => import(pathToFileURL(path.join(ROOT, rel)).href + qv);

/* Mock ringan lingkungan DOM/Storage di Node */
const memStore = new Map();
globalThis.localStorage = {
  getItem: k => (memStore.has(k) ? memStore.get(k) : null),
  setItem: (k, v) => memStore.set(k, String(v)),
  removeItem: k => memStore.delete(k),
  clear: () => memStore.clear(),
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.document = {
  addEventListener: () => {},
  removeEventListener: () => {},
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ children: [], childNodes: [], innerHTML: '', textContent: '', style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null, appendChild() {}, remove() {} }),
  documentElement: { dataset: {}, style: { setProperty() {} } },
  body: { classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {} },
};

const { state } = await mod('docs/core/store.js');
const { createZipBlob } = await mod('docs/renamer/zip.js');
const { extractZip } = await mod('docs/renamer/unzip.js');

const { buatPdfMultiHalaman, ekstrakStrukOtomatis } = await mod('docs/notes/pemindai-dokumen.js');
const { cariDalamSuara, ekstrakBabRekaman, formatDetikBab } = await mod('docs/notes/audio-bab.js');
const { buatHtmlMandiri, buatEpubBlob, buatDocxBlob, renderSvgKartuKutipan } = await mod('docs/notes/ekspor-pro.js');
const { uraiCatatanMarkdownObsidian, uraiObsidianZip, uraiEvernoteEnex, terapkanImporVault } = await mod('docs/notes/impor-vault.js');
const { aturSoundtrackCatatan } = await mod('docs/notes/soundtrack-catatan.js');

let pass = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`PASS  ${nama}`);
  pass++;
}

await uji('C3.31: buatPdfMultiHalaman menghasilkan %PDF-1.4 valid & ekstrakStrukOtomatis membaca item/total', async () => {
  const dummyJpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0xFF, 0xD9]);
  const pdf = buatPdfMultiHalaman([
    { jpegBytes: dummyJpeg, width: 800, height: 1200 },
    { jpegBytes: dummyJpeg, width: 800, height: 1200 },
  ]);
  const head = new TextDecoder().decode(pdf.slice(0, 8));
  const tail = new TextDecoder().decode(pdf.slice(pdf.length - 40));
  assert.equal(head, '%PDF-1.4');
  assert.ok(tail.includes('%%EOF'), 'PDF harus diakhiri %%EOF');
  assert.ok(new TextDecoder().decode(pdf).includes('/Count 2'), 'PDF harus memuat 2 halaman');

  const struk = ekstrakStrukOtomatis('KOPI NUSANTARA\n2026-12-11\nKopi Susu 22.000\nCroissant 28.000\nTOTAL 50.000\nTUNAI 100.000');
  assert.equal(struk.toko, 'KOPI NUSANTARA');
  assert.equal(struk.tanggal, '2026-12-11');
  assert.equal(struk.items.length, 2);
  assert.equal(struk.total, 50000);
});

await uji('C3.32: pencarian dalam transkrip & bab audio menemukan detik tepat & menghormati catatan terkunci', async () => {
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ n_lock: { salt: 'x', hash: 'y' } }));
  const sample = [
    {
      id: 'n_ok',
      title: 'Rapat Produk',
      blocks: [{
        id: 'b_aud',
        type: 'audio',
        meta: {
          title: 'Rekaman Rapat Q4',
          marks: [{ t: 95, label: 'Target rilis Desember' }],
          transcript: [{ t: 210, text: 'Kita pastikan fitur EPUB berjalan offline' }],
        },
      }],
    },
    {
      id: 'n_lock',
      title: 'Rahasia',
      blocks: [{ id: 'b_s', type: 'audio', meta: { marks: [{ t: 10, label: 'EPUB rahasia' }] } }],
    },
  ];
  assert.equal(formatDetikBab(95), '01:35');
  assert.equal(ekstrakBabRekaman(sample[0].blocks[0].meta).length, 2);

  const hasil = cariDalamSuara('epub', sample);
  assert.equal(hasil.length, 1, 'Catatan terkunci tidak boleh bocor ke hasil pencarian suara');
  assert.equal(hasil[0].noteId, 'n_ok');
  assert.equal(hasil[0].detik, 210);
  localStorage.removeItem('hara.v1.kunci');
});

await uji('C3.33: ekspor HTML Mandiri, EPUB 3 valid, DOCX OOXML valid, & Kartu Kutipan SVG', async () => {
  const catatan = {
    id: 'n_pub',
    title: 'Esai Produktivitas Offline',
    tags: ['esai', 'produktivitas'],
    updatedAt: Date.now(),
    blocks: [
      { id: 'b1', type: 'heading', content: 'Pendahuluan', meta: { level: 2 } },
      { id: 'b2', type: 'paragraph', content: 'Menulis tanpa gangguan internet meningkatkan fokus.' },
      { id: 'b3', type: 'todo', content: 'Terbitkan e-book', meta: { checked: true } },
    ],
  };

  const html = buatHtmlMandiri(catatan);
  assert.ok(html.includes('<!DOCTYPE html>') && html.includes('Esai Produktivitas Offline'));

  const epubBlob = await buatEpubBlob([catatan], { judulBuku: 'Buku Uji Hara' });
  const epubFiles = await extractZip(epubBlob);
  const epubNames = epubFiles.map(f => f.fullPath || f.name);
  assert.equal(epubNames[0], 'mimetype', 'Entri pertama EPUB harus mimetype');
  assert.ok(epubNames.includes('META-INF/container.xml'));
  assert.ok(epubNames.includes('OEBPS/content.opf'));
  assert.ok(epubNames.includes('OEBPS/ch1.xhtml'));

  const docxBlob = await buatDocxBlob(catatan);
  const docxFiles = await extractZip(docxBlob);
  const docxNames = docxFiles.map(f => f.fullPath || f.name);
  assert.ok(docxNames.includes('[Content_Types].xml'));
  assert.ok(docxNames.includes('word/document.xml'));

  const svg = renderSvgKartuKutipan('Fokus adalah seni mengatakan tidak.', { judul: 'Esai', tema: 'malam' });
  assert.ok(svg.startsWith('<svg') && svg.includes('Fokus adalah seni'));
});

await uji('C3.34: impor Obsidian (.zip) & Evernote (.enex) mempertahankan wikilink, tag, folder & todo', async () => {
  const md = '---\ntags: [riset, ai]\nstatus: aktif\n---\n# Catatan Utama\nLihat juga [[Ide Besar]] #fokus\n- [x] Selesai dibaca\n- [ ] Rangkum';
  const sp = uraiCatatanMarkdownObsidian('Kuliah/AI/Catatan Utama.md', md);
  assert.equal(sp.title, 'Catatan Utama');
  assert.equal(sp.folder, 'Kuliah / AI');
  assert.ok(sp.tags.includes('riset') && sp.tags.includes('fokus'));
  assert.ok(sp.blocks.some(b => b.content.includes('class="wl"') && b.content.includes('[[Ide Besar]]')));

  const zipBlob = await createZipBlob([
    { name: 'Proyek/Roadmap.md', data: md },
    { name: '.obsidian/app.json', data: '{}' },
  ]);
  const dariZip = await uraiObsidianZip(zipBlob);
  assert.equal(dariZip.length, 1, 'Berkas .obsidian/ harus diabaikan');
  assert.equal(dariZip[0].folder, 'Proyek');

  const enex = `<?xml version="1.0" encoding="UTF-8"?><en-export>
    <note><title>Belanja Bulanan</title><tag>rumah</tag>
    <content><![CDATA[<en-note><div><en-todo checked="true"/>Beras</div><div><en-todo checked="false"/>Gula</div></en-note>]]></content>
    </note></en-export>`;
  const dariEnex = uraiEvernoteEnex(enex);
  assert.equal(dariEnex.length, 1);
  assert.equal(dariEnex[0].title, 'Belanja Bulanan');
  assert.deepEqual(dariEnex[0].tags, ['rumah']);
  assert.equal(dariEnex[0].blocks.filter(b => b.type === 'todo').length, 2);

  state.notes = [];
  state.folders = [];
  state.seq = 1;
  const masuk = terapkanImporVault([...dariZip, ...dariEnex]);
  assert.equal(masuk, 2);
  assert.equal(state.notes.length, 2);
});

await uji('C3.35: aturSoundtrackCatatan memasang & melepas soundtrack Musik Hara di catatan', async () => {
  const n = { id: 'n_st', title: 'Belajar', blocks: [] };
  assert.equal(aturSoundtrackCatatan(n, { jenis: 'playlist', id: 'pl-1', nama: 'Lo-Fi Fokus' }), true);
  assert.deepEqual(n.soundtrack, { jenis: 'playlist', id: 'pl-1', nama: 'Lo-Fi Fokus' });
  assert.equal(aturSoundtrackCatatan(n, null), true);
  assert.equal(n.soundtrack, undefined);
});

await uji('C3.36: berkas Android Quick Settings Tile, Home Widget, Manifest & deep-link PWA terpasang', async () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('QuickCaptureTileService'));
  assert.ok(manifest.includes('QuickCaptureWidgetProvider'));
  assert.ok(fs.existsSync(path.join(ROOT, 'android/app/src/main/java/id/hara/app/QuickCaptureTileService.java')));
  assert.ok(fs.existsSync(path.join(ROOT, 'android/app/src/main/java/id/hara/app/QuickCaptureWidgetProvider.java')));
  assert.ok(fs.existsSync(path.join(ROOT, 'android/app/src/main/res/layout/widget_quick_capture.xml')));
  assert.ok(fs.existsSync(path.join(ROOT, 'android/app/src/main/res/xml/widget_quick_capture_info.xml')));
  assert.ok(appJs.includes('hara:aksi-cepat') && appJs.includes("sp.get('tangkap')"));
});

console.log(`\nSemua ${pass}/6 uji Catatan V3 Bagian 6 LULUS.`);
