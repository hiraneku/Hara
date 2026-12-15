/* Uji menyeluruh: Studio Zine & Komik (MVP + Batch 1: 9 layout/diagonal, swap/flip, font Canvas nyata,
   duplikat/layer balon, box hit-test, reorder halaman, Undo pool interning & Rak Proyek IDB). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const simpanSrc = fs.readFileSync(new URL('../../docs/zine/simpan.js', import.meta.url), 'utf8');
const matchV = simpanSrc.match(/logika\.js\?v=([0-9]+)/);
const q = matchV ? `?v=${matchV[1]}` : '';

const {
  TATA_LETAK_ZINE, proyekZineBaru, normalisasiProyekZine, hitungRectPanel,
  gantiLayoutHalaman, buatBalon, buatHalamanZine, bangunPdfDariJpegPages,
  fontCanvasBalon, tukarPanelHalaman, geserUrutanHalaman,
  duplikatBalonHalaman, geserLayerBalon, hitungBoxBalonNorm, buatPoolUndoZine,
  buatProyekDariTemplate, buatStikerKomik, hitungSlotMiniZineA4,
  normalisasiSketsaPanel, hitungCrc32, bangunZipStored,
  bangunStoryboardDariTeks, jawabTanyaZine,
} = await import(`../../docs/zine/logika.js${q}`);
const {
  simpanProyekZine, muatProyekZineAktif, duplikatProyekZine, daftarProyekZineAsync,
  hapusProyekZine, ringkasZineUntukBeranda,
} = await import(`../../docs/zine/simpan.js${q}`);
const { renderZine } = await import(`../../docs/zine/layar.js${q}`);

let lolos = 0;
async function uji(nama, fn) {
  await fn();
  lolos++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Studio Zine & Komik ===');

await uji('1. 9 tata letak panel menghasilkan rect dalam batas halaman & non-degenerat', () => {
  assert.ok(TATA_LETAK_ZINE.length >= 9);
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

await uji('2. Ganti tata letak mempertahankan gambar panel yang sudah terpasang', () => {
  const p = proyekZineBaru('Komik Uji');
  p.halaman[0].panel[0].src = 'data:image/png;base64,AAAA';
  p.halaman[0].panel[0].sumber = 'pixel';
  const baru = gantiLayoutHalaman(p.halaman[0], 'enam');
  assert.equal(baru.panel.length, 6);
  assert.equal(baru.panel[0].src, 'data:image/png;base64,AAAA');
  assert.equal(baru.panel[0].sumber, 'pixel');
});

await uji('3. Normalizer memblokir skema URL berbahaya (javascript:/vbscript:)', () => {
  const p = proyekZineBaru('Aman');
  p.halaman[0].panel[0].src = 'javascript:alert(1)';
  p.halaman[0].balon.push(buatBalon('dialog', { teks: 'Halo!' }));
  const ok = normalisasiProyekZine(p);
  assert.equal(ok.halaman[0].panel[0].src, '');
  assert.equal(ok.halaman[0].balon.length, 1);
});

await uji('4. Generator PDF-1.4 murni valid header, Kids/Count, xref offset & %%EOF', () => {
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
  assert.ok(mXref);
  assert.equal(teks.slice(Number(mXref[1]), Number(mXref[1]) + 4), 'xref');
});

await uji('5. Simpan/muat proyek & render DOM Studio Zine', () => {
  localStorage.clear();
  const p = proyekZineBaru('Edisi Pertama');
  p.halaman[0].balon.push(buatBalon('sfx', { teks: 'BAM!' }));
  const res = simpanProyekZine(p);
  assert.equal(res.ok, true);
  assert.equal(muatProyekZineAktif().judul, 'Edisi Pertama');
  const html = renderZine();
  assert.ok(html.includes('zn-canvas') && html.includes('Edisi Pertama') && html.includes('data-zn-buka-rak'));
});

await uji('6. Batch 1: Fix font Canvas nyata (tanpa var(--sans)) & swap/flip/rotasi panel', () => {
  const b = buatBalon('sfx', { teks: 'WHOOSH!' });
  const font = fontCanvasBalon(b);
  assert.ok(!font.includes('var('));
  const p = proyekZineBaru('Swap');
  p.halaman[0].panel[0].label = 'A';
  p.halaman[0].panel[1].label = 'B';
  tukarPanelHalaman(p.halaman[0], 0, 1);
  assert.equal(p.halaman[0].panel[0].label, 'B');
  p.halaman[0].panel[0].flipX = true;
  p.halaman[0].panel[0].rotasi = 15;
  const ok = normalisasiProyekZine(p);
  assert.equal(ok.halaman[0].panel[0].flipX, true);
  assert.equal(ok.halaman[0].panel[0].rotasi, 15);
});

await uji('7. Batch 1: Duplikat/layer balon & hit-test kotak dinamis', () => {
  const hal = buatHalamanZine('tiga');
  const b1 = buatBalon('dialog', { teks: 'Satu baris' });
  const b2 = buatBalon('dialog', { teks: 'Teks panjang yang seharusnya membungkus ke beberapa baris agar box lebih tinggi' });
  hal.balon.push(b1, b2);
  geserLayerBalon(hal, b1.id, 'naik');
  assert.equal(hal.balon[1].id, b1.id);
  const copy = duplikatBalonHalaman(hal, b1.id);
  assert.ok(copy && copy.id !== b1.id && hal.balon.length === 3);
  assert.ok(hitungBoxBalonNorm(b2).halfH > hitungBoxBalonNorm(b1).halfH);
});

await uji('8. Batch 1: Urut ulang halaman & Rak Proyek (IDB fallback + duplikat + hapus)', async () => {
  localStorage.clear();
  const p = proyekZineBaru('Seri A');
  p.halaman.push(buatHalamanZine('empat', 'isi'));
  p.halaman[0].jenis = 'sampul';
  const idAwal = p.halaman[0].id;
  geserUrutanHalaman(p, 0, 1);
  assert.equal(p.halaman[1].id, idAwal);
  simpanProyekZine(p);
  const salin = duplikatProyekZine(p);
  assert.notEqual(salin.id, p.id);
  assert.ok((await daftarProyekZineAsync()).length >= 2);
  hapusProyekZine(salin.id);
  assert.ok(!(await daftarProyekZineAsync()).some(x => x.id === salin.id));
});

await uji('9. Batch 1: Undo/Redo pool dengan interning base64 ringan', () => {
  const pool = buatPoolUndoZine(10);
  const big = 'data:image/png;base64,' + 'A'.repeat(1200);
  const p = proyekZineBaru('Pool');
  p.halaman[0].panel[0].src = big;
  pool.catat(p);
  p.judul = 'Diubah';
  const prev = pool.undo(p);
  assert.equal(prev.judul, 'Pool');
  assert.equal(prev.halaman[0].panel[0].src, big);
  const next = pool.redo(prev);
  assert.equal(next.judul, 'Diubah');
});

await uji('10. Batch 2: Filter CMYK/Posterize/Duo-Tone, Risograph, Grain & Speedline', () => {
  const p = proyekZineBaru('Riso');
  p.presetRiso = 'biru-koral';
  p.grainKertas = 45;
  p.halaman[0].panel[0].filter = 'cmyk';
  p.halaman[0].panel[0].intensitasFilter = 1.3;
  p.halaman[0].panel[0].speedline = 'radial';
  const ok = normalisasiProyekZine(p);
  assert.equal(ok.presetRiso, 'biru-koral');
  assert.equal(ok.grainKertas, 45);
  assert.equal(ok.halaman[0].panel[0].filter, 'cmyk');
  assert.equal(ok.halaman[0].panel[0].speedline, 'radial');
});

await uji('11. Batch 2: Stiker vektor komik & normalizer sketsa tinta bebas', () => {
  const p = proyekZineBaru('Stiker');
  p.halaman[0].stiker.push(buatStikerKomik('burst'));
  p.halaman[0].panel[0].sketsa = normalisasiSketsaPanel([{ warna: '#181816', tebal: 4, pts: [[0.1, 0.2], [0.8, 0.9]] }]);
  const ok = normalisasiProyekZine(p);
  assert.equal(ok.halaman[0].stiker.length, 1);
  assert.equal(ok.halaman[0].panel[0].sketsa[0].pts.length, 2);
});

await uji('12. Batch 2: Imposition Mini-Zine 8-Hal A4 & Template Edisi', () => {
  const slots = hitungSlotMiniZineA4(1684, 1190, 32);
  assert.equal(slots.length, 8);
  assert.equal(slots.filter(s => s.rotasi === 180).length, 4);
  assert.equal(slots.find(s => s.col === 3 && s.row === 1).pageIdx, 0); // Sampul depan kanan bawah
  assert.equal(slots.find(s => s.col === 2 && s.row === 1).pageIdx, 7); // Sampul belakang
  const tpl = buatProyekDariTemplate('yonkoma');
  assert.equal(tpl.halaman[0].layoutId, 'yonkoma');
  assert.ok(tpl.halaman[0].balon.length === 4);
});

await uji('13. Batch 3: Storyboard otomatis dari teks/catatan & Asisten summary', () => {
  const hals = bangunStoryboardDariTeks('Sore di Kota', 'Matahari mulai turun. "Mau kopi?" Awas hujan turun!', buatHalamanZine, buatBalon);
  assert.equal(hals[0].jenis, 'sampul');
  assert.equal(hals[0].judulCover, 'Sore di Kota');
  assert.ok(hals[1].balon.some(b => b.jenis === 'dialog'));
  const p = proyekZineBaru('Ringkas Uji');
  p.halaman = hals;
  assert.match(jawabTanyaZine(p), /Ringkas Uji/);
});

await uji('14. Batch 3: Generator ZIP Stored (.cbz) valid magic PK, CRC32 & EOCD', () => {
  const payload = new TextEncoder().encode('123456789');
  assert.equal(hitungCrc32(payload), 0xCBF43926); // vektor uji IEEE 802.3 resmi
  const zip = bangunZipStored([
    { name: '001.jpg', bytes: new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]) },
    { name: '002.jpg', bytes: new Uint8Array([0xFF, 0xD8, 0x00, 0xD9]) },
  ]);
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(dv.getUint32(0, true), 0x04034B50); // Local File Header
  assert.equal(dv.getUint32(zip.length - 22, true), 0x06054B50); // EOCD
  assert.equal(dv.getUint16(zip.length - 12, true), 2); // total entries
});

await uji('15. Batch 3: Widget Lanjutkan Zine Beranda & round-trip JSON', () => {
  localStorage.clear();
  const p = proyekZineBaru('Zine Beranda');
  p.edisi = 'Vol. 7';
  simpanProyekZine(p);
  const r = ringkasZineUntukBeranda();
  assert.equal(r.judul, 'Zine Beranda');
  assert.equal(r.edisi, 'Vol. 7');
  const cloned = normalisasiProyekZine(JSON.parse(JSON.stringify(p)));
  assert.equal(cloned.judul, 'Zine Beranda');
  assert.equal(cloned.v, 4);

  // Regresi: flag UTF-8 (0x0800) pada arsip ZIP/.cbz LFH
  const zip = bangunZipStored([{ name: 'halaman-1.jpg', bytes: new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]) }]);
  const zView = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(zView.getUint16(6, true), 0x0800);
});

console.log(`Studio Zine & Komik: ${lolos}/${lolos} lulus.`);
process.exit(0);
