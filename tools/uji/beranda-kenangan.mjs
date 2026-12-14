/* Uji Beranda Paket 5.3 — Widget "Papan Kenangan" (Photo & Pixel Pinboard):
   1. Slot widget 'kenangan' terdaftar lengkap di URUTAN_WIDGET_BAWAAN & DAFTAR_WIDGET_BERANDA (aktif default).
   2. Validasi keamanan URL gambar (`urlGambarAman`): terima data:image/ & blob:, tolak javascript: & HTML.
   3. Susun item gabungan (Pin Pribadi + Studio Piksel pixel-perfect + Studio Foto) terurut terbaru.
   4. CRUD Pin Pribadi (tambah, ubah caption, hapus) & tukar gaya Polaroid ↔ Film 35mm + render DOM.
   5. Anti-XSS total & paritas 100% kamus i18n EN & JA untuk docs/home/beranda-kenangan.js. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="bh-kenangan-wadah"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;

const verMatch = fs.readFileSync('docs/home/beranda-kenangan.js', 'utf8').match(/\?v=\d+/);
const vq = verMatch ? verMatch[0] : '';

const {
  URUTAN_WIDGET_BAWAAN, DAFTAR_WIDGET_BERANDA, ambilTemaBeranda,
} = await import(`../../docs/home/beranda-tema.js${vq}`);
const {
  urlGambarAman, ambilPengaturanKenangan, aturGayaKenangan,
  tambahPinKenangan, ubahCaptionPinKenangan, hapusPinKenangan,
  susunItemKenangan, kenanganWidgetHtml,
} = await import(`../../docs/home/beranda-kenangan.js${vq}`);
const { EN } = await import(`../../docs/core/bahasa-en.js${vq}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js${vq}`);

const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

let lolos = 0;
let gagal = 0;
async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  ✓ ${nama}`);
    lolos++;
  } catch (err) {
    console.error(`  ✗ ${nama}\n   `, err.message);
    gagal++;
  }
}

console.log('=== Uji Beranda Paket 5.3: Widget "Papan Kenangan" (Pinboard) ===');

await uji('1. Slot widget "kenangan" terdaftar di beranda-tema.js & aktif default', () => {
  assert.ok(URUTAN_WIDGET_BAWAAN.includes('kenangan'), 'kenangan ada di URUTAN_WIDGET_BAWAAN');
  assert.ok(DAFTAR_WIDGET_BERANDA.some(w => w.id === 'kenangan' && w.bawaan === true), 'kenangan terdaftar sebagai widget bawaan');
  const tema = ambilTemaBeranda();
  assert.equal(tema.widget.tampil.kenangan, true, 'tampil.kenangan aktif default');
});

await uji('2. Validasi keamanan URL gambar menolak skema berbahaya', () => {
  assert.equal(urlGambarAman(PNG_1PX), PNG_1PX);
  assert.equal(urlGambarAman('blob:https://hara.local/abc-123'), 'blob:https://hara.local/abc-123');
  assert.equal(urlGambarAman('javascript:alert(1)'), '');
  assert.equal(urlGambarAman('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(urlGambarAman('https://evil.example/x.png'), '');
});

await uji('3. susunItemKenangan menggabungkan Pin, Studio Piksel (pixel-perfect), & Studio Foto', () => {
  const items = susunItemKenangan({
    pinPribadi: [{ id: 'p1', caption: 'Kopi Senja', dibuat: 1000, dataUrl: PNG_1PX }],
    proyekPiksel: [{ id: 'px1', nama: 'Ksatria 16-bit', lebar: 32, tinggi: 32, preview: PNG_1PX, diubah: 3000 }],
    proyekFoto: [{ id: 'ft1', nama: 'Kyoto Malam', lebar: 1200, tinggi: 800, thumb: PNG_1PX, diubah: 2000 }],
  });
  assert.equal(items.length, 3, 'ketiga sumber bergabung');
  assert.equal(items[0].sumber, 'piksel', 'terurut terbaru dulu (piksel=3000)');
  assert.equal(items[0].pixelArt, true, 'karya piksel ditandai pixelArt=true');
  assert.equal(items[1].sumber, 'foto');
  assert.equal(items[2].sumber, 'pin');
});

await uji('4. CRUD Pin Pribadi & tukar gaya Polaroid ↔ Film 35mm + render DOM', async () => {
  localStorage.clear();
  const entri = await tambahPinKenangan({ dataUrl: PNG_1PX, caption: 'Pantai Sore' });
  assert.ok(entri && entri.id, 'pin baru tersimpan');
  assert.equal(ambilPengaturanKenangan().pin.length, 1);

  assert.equal(ubahCaptionPinKenangan(entri.id, 'Senja Balikpapan'), true);
  assert.equal(ambilPengaturanKenangan().pin[0].caption, 'Senja Balikpapan');

  // Render gaya Polaroid (default)
  let html = kenanganWidgetHtml(ambilTemaBeranda());
  assert.ok(html.includes('id="bh-kenangan-card"'), 'kartu papan kenangan dirender');
  assert.ok(html.includes('is-polaroid'), 'gaya default Polaroid');
  assert.ok(html.includes('Senja Balikpapan'), 'caption terbaru tampil');

  // Tukar ke gaya Film 35mm
  assert.equal(aturGayaKenangan('film'), 'film');
  html = kenanganWidgetHtml(ambilTemaBeranda());
  assert.ok(html.includes('is-film') && html.includes('01A'), 'gaya Film 35mm & nomor frame 01A tampil');

  // Hapus pin
  assert.equal(await hapusPinKenangan(entri.id), true);
  assert.equal(ambilPengaturanKenangan().pin.length, 0);
  html = kenanganWidgetHtml(ambilTemaBeranda());
  assert.ok(html.includes('bh-pb-empty'), 'tampilan ajakan kosong muncul saat belum ada media');
});

await uji('5. Anti-XSS total & paritas 100% kamus i18n EN & JA untuk docs/home/beranda-kenangan.js', async () => {
  localStorage.clear();
  await tambahPinKenangan({ dataUrl: PNG_1PX, caption: '<img src=x onerror=alert(1)>' });
  const html = kenanganWidgetHtml(ambilTemaBeranda());
  assert.ok(!html.includes('<img src=x'), 'XSS tag ter-escape penuh');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'caption ditampilkan aman');

  const src = fs.readFileSync('docs/home/beranda-kenangan.js', 'utf8');
  const kunci = new Set([
    'Papan Kenangan (Pinboard)',
    'Polaroid & Film 35mm dari Foto & Studio Piksel',
  ]);
  for (const m of src.matchAll(/\btr\(\s*'((?:\\'|[^'])+)'\s*\)/g)) {
    kunci.add(m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n'));
  }
  const missEn = [...kunci].filter(k => !(k in EN));
  const missJa = [...kunci].filter(k => !(k in JA));
  assert.deepEqual(missEn, [], `Kunci EN belum ada: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `Kunci JA belum ada: ${missJa.join(', ')}`);
});

if (gagal > 0) {
  console.error(`\n✗ ${gagal} gagal, ${lolos} lulus.`);
  process.exit(1);
}
console.log(`\n✓ Semua ${lolos} uji Beranda Paket 5.3 (Papan Kenangan) lulus!`);
