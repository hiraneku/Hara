/**
 * Uji otomatis Beranda — Strip "Lanjutkan Terakhir" ("Continue & Creative Dock"):
 *   1. Penyusunan kartu: prioritas catatan disematkan/terbaru, hormati catatan terkunci, & skip welcome bila ada catatan user
 *   2. Kartu proyek Studio Piksel (preview & dimensi), Studio Foto, & fallback kartu ajakan + Renamer
 *   3. Toggle On/Off tema `kartu.lanjut`, render DOM & chip cepat Piksel/Foto/Renamer
 *   4. CSS pixelated tajam & i18n EN/JA lengkap tanpa merusak fondasi Beranda
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="bh-root"><div id="bh-lanjut-wadah"></div></div></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;

const { susunItemLanjutkan, waktuRelatifSingkat, lanjutDockHtml } = await import('../../docs/home/beranda-lanjut.js');
const { normalisasiTemaBeranda } = await import('../../docs/home/beranda-tema.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function tes(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('▶ Uji Beranda — Strip Lanjutkan Terakhir & Studio Kreatif');

tes('1. susunItemLanjutkan: prioritas pinned > terbaru, hormati privasi, & lewati welcome', () => {
  const skrg = 1_765_600_000_000;
  const items = susunItemLanjutkan({
    notes: [
      { id: 'w', title: 'Selamat Datang', welcome: true, updated: skrg },
      { id: 'n1', title: 'Ide Lama Dipin', pinned: true, blocks: [{ content: 'Isi penting' }], tags: ['ide'], updated: skrg - 3600000 },
      { id: 'n2', title: 'Catatan Baru', blocks: [{ content: 'Baru ditulis' }], tags: [], updated: skrg - 60000 },
      { id: 'n3', title: 'Catatan Rahasia', locked: true, blocks: [{ content: 'rahasia' }], updated: skrg },
    ],
    proyekPiksel: [
      { id: 'px1', nama: 'Kucing 16bit', lebar: 32, tinggi: 32, preview: 'data:image/png;base64,AA', diubah: skrg - 120000 },
    ],
    proyekFoto: [
      { id: 'ft1', nama: 'Senja Balikpapan', lebar: 1080, tinggi: 1350, thumb: 'data:image/jpeg;base64,BB', diubah: skrg - 180000 },
    ],
    cekTerlihat: n => !n.locked,
    sekarang: skrg,
  });

  const notesOut = items.filter(x => x.tipe === 'catatan');
  assert.equal(notesOut.length, 2);
  assert.equal(notesOut[0].id, 'n1', 'catatan disematkan harus tampil pertama');
  assert.equal(notesOut[1].id, 'n2', 'catatan terkunci dan welcome tidak boleh tampil');

  const pix = items.find(x => x.tipe === 'piksel');
  assert.equal(pix.id, 'px1');
  assert.equal(pix.dimensi, '32×32');

  const foto = items.find(x => x.tipe === 'foto');
  assert.equal(foto.id, 'ft1');

  assert.ok(items.some(x => x.tipe === 'aksi-renamer'), 'pintasan Renamer selalu tersedia');
});

tes('2. Fallback kartu ajakan Studio Piksel & Studio Foto saat belum ada proyek', () => {
  const items = susunItemLanjutkan({ notes: [], proyekPiksel: [], proyekFoto: [] });
  assert.ok(items.some(x => x.tipe === 'aksi-piksel'));
  assert.ok(items.some(x => x.tipe === 'aksi-foto'));
  assert.ok(items.some(x => x.tipe === 'aksi-renamer'));
  assert.ok(waktuRelatifSingkat(Date.now() - 30000).length > 0);
});

tes('3. Render DOM, 3 chip studio, & toggle tema kartu.lanjut On/Off', () => {
  const tOn = normalisasiTemaBeranda({});
  assert.equal(tOn.kartu.lanjut, true);
  const html = lanjutDockHtml(tOn);
  assert.ok(html.includes('id="bh-lanjut"'));
  assert.ok(html.includes('data-ln-id="pixel"') && html.includes('data-ln-id="foto"') && html.includes('data-ln-id="renamer"'));

  const tOff = normalisasiTemaBeranda({ kartu: { lanjut: false } });
  assert.equal(lanjutDockHtml(tOff), '');
});

tes('4. CSS carousel pixelated tajam & i18n EN/JA lengkap tanpa merusak fondasi Beranda', () => {
  const css = fs.readFileSync('docs/styles/beranda.css', 'utf8');
  assert.ok(css.includes('body.layar-beranda .head { display: none; }'));
  assert.ok(css.includes('.bh-ln-rail') && css.includes('.bh-ln-prev-pix img') && css.includes('image-rendering: pixelated'));
  for (const k of ['Lanjutkan Terakhir', 'Lanjutkan', 'Strip Lanjutkan & Studio Kreatif']) {
    assert.ok(EN[k], `EN hilang: ${k}`);
    assert.ok(JA[k], `JA hilang: ${k}`);
  }
});

console.log(`✅ Semua ${lulus} pengujian Beranda Strip Lanjutkan Terakhir LULUS!`);
