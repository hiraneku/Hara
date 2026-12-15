/* Uji menyeluruh: Studio Zine & Komik (layout, normalizer, PDF-1.4 valid byte/xref, render DOM). */
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const {
  TATA_LETAK_ZINE, proyekZineBaru, normalisasiProyekZine, hitungRectPanel,
  gantiLayoutHalaman, buatBalon, bangunPdfDariJpegPages,
} = await import('../../docs/zine/logika.js');
const { simpanProyekZine, muatProyekZineAktif } = await import('../../docs/zine/simpan.js');
const { renderZine } = await import('../../docs/zine/layar.js');

let lolos = 0;
function uji(nama, fn) {
  fn();
  lolos++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Studio Zine & Komik ===');

uji('1. 6 tata letak panel menghasilkan rect dalam batas halaman & non-degenerat', () => {
  for (const lay of TATA_LETAK_ZINE) {
    const rects = hitungRectPanel(lay.id, 800, 1000, 16, 28);
    assert.equal(rects.length, lay.slots.length);
    for (const r of rects) {
      assert.ok(r.x >= 28 && r.y >= 28);
      assert.ok(r.x + r.w <= 772 && r.y + r.h <= 972);
      assert.ok(r.w > 50 && r.h > 50);
    }
  }
});

uji('2. Ganti tata letak mempertahankan gambar panel yang sudah terpasang', () => {
  const p = proyekZineBaru('Komik Uji');
  p.halaman[0].panel[0].src = 'data:image/png;base64,AAAA';
  p.halaman[0].panel[0].sumber = 'pixel';
  const baru = gantiLayoutHalaman(p.halaman[0], 'enam');
  assert.equal(baru.panel.length, 6);
  assert.equal(baru.panel[0].src, 'data:image/png;base64,AAAA');
  assert.equal(baru.panel[0].sumber, 'pixel');
});

uji('3. Normalizer memblokir skema URL berbahaya (javascript:/vbscript:)', () => {
  const p = proyekZineBaru('Aman');
  p.halaman[0].panel[0].src = 'javascript:alert(1)';
  p.halaman[0].balon.push(buatBalon('dialog', { teks: 'Halo!' }));
  const ok = normalisasiProyekZine(p);
  assert.equal(ok.halaman[0].panel[0].src, '');
  assert.equal(ok.halaman[0].balon.length, 1);
});

uji('4. Generator PDF-1.4 murni valid header, Kids/Count, xref offset & %%EOF', () => {
  const dummyJpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0xFF, 0xD9]);
  const pdfBytes = bangunPdfDariJpegPages([
    { jpegBytes: dummyJpeg, width: 800, height: 1000 },
    { jpegBytes: dummyJpeg, width: 800, height: 1000 },
  ]);
  const teks = new TextDecoder('latin1').decode(pdfBytes);
  assert.ok(teks.startsWith('%PDF-1.4\n'));
  assert.ok(teks.includes('/Count 2'));
  assert.ok(teks.includes('/Filter /DCTDecode'));
  assert.ok(teks.includes('%%EOF\n'));
  const mXref = teks.match(/startxref\n(\d+)\n/);
  assert.ok(mXref, 'startxref harus ada');
  const posXref = Number(mXref[1]);
  assert.equal(teks.slice(posXref, posXref + 4), 'xref', 'offset xref harus tepat byte');
});

uji('5. Simpan/muat proyek & render DOM Studio Zine', () => {
  localStorage.clear();
  const p = proyekZineBaru('Edisi Pertama');
  p.halaman[0].balon.push(buatBalon('sfx', { teks: 'BAM!' }));
  const res = simpanProyekZine(p);
  assert.equal(res.ok, true);
  const loaded = muatProyekZineAktif();
  assert.equal(loaded.judul, 'Edisi Pertama');
  assert.equal(loaded.halaman[0].balon[0].teks, 'BAM!');

  const html = renderZine();
  assert.ok(html.includes('zn-canvas') && html.includes('Edisi Pertama') && html.includes('PDF'));
});

console.log(`Studio Zine & Komik: ${lolos}/${lolos} lulus.`);
process.exit(0);
