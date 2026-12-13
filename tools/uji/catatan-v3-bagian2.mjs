/* Suite Uji Regresi Catatan V3 — Bagian 2 (C3.10–C3.13)
   Menguji Infinite Canvas, Knowledge Graph V2, Mindmap Instan, & Smart Entity Extractor. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div class="ed-doc"></div><div id="pop"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.Node = dom.window.Node;
globalThis.NodeFilter = dom.window.NodeFilter;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;

const ver = (fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/) || ['', ''])[1];
const qv = ver ? `?v=${ver}` : '';

const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${qv}`);
const {
  buatPapanKanvas, muatDaftarKanvas, simpanDaftarKanvas,
  tambahKartuKanvas, tambahTepiKanvas, hapusKartuKanvas, eksporKanvasSvg,
} = await import(`../../docs/notes/kanvas-spasial.js${qv}`);
const { bangunDataGraf } = await import(`../../docs/notes/graf-cerdas.js${qv}`);
const { bangunPohonOutline, renderSvgMindmapInteraktif } = await import(`../../docs/notes/mindmap-outline.js${qv}`);
const { ekstrakEntitasCatatan } = await import(`../../docs/notes/entitas-cerdas.js${qv}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('Catatan V3 — Bagian 2 (C3.10–C3.13):');

/* C3.10 · Mesin Infinite Canvas / Papan Putih Spasial */
await uji('C3.10 Infinite Canvas: CRUD papan/kartu/panah, simpan localStorage, & ekspor SVG', () => {
  localStorage.clear();
  const papan = buatPapanKanvas('Riset Produk');
  const k1 = tambahKartuKanvas(papan, { jenis: 'sticky', teks: 'Ide Utama', warna: 'biru', x: 100, y: 120 });
  const nRef = makeNote({ title: 'Dokumen Riset', blocks: [makeBlock({ content: 'Wawancara 10 pengguna' })] });
  const k2 = tambahKartuKanvas(papan, { jenis: 'note', noteId: nRef.id, teks: nRef.title, x: 380, y: 120 });
  const e1 = tambahTepiKanvas(papan, k1.id, k2.id, 'mengacu ke');
  assert.ok(e1 && papan.tepi.length === 1);
  assert.equal(k1.x % 16, 0, 'snap grid 16px');

  assert.equal(simpanDaftarKanvas([papan]), true);
  const dimuat = muatDaftarKanvas();
  assert.equal(dimuat[0].nama, 'Riset Produk');
  assert.equal(dimuat[0].kartu.length, 3);

  const svg = eksporKanvasSvg(papan, [nRef]);
  assert.ok(svg.includes('<svg') && svg.includes('Dokumen Riset') && svg.includes('mengacu ke'));

  hapusKartuKanvas(papan, k1.id);
  assert.equal(papan.tepi.length, 0, 'menghapus kartu ikut membersihkan panah terkait');
});

/* C3.11 · Upgrade Knowledge Graph Interaktif */
await uji('C3.11 Knowledge Graph V2: wikilink+alias, tepi semantik AI, filter tag/ruang/yatim, & privasi terkunci', () => {
  localStorage.clear();
  const nA = makeNote({
    title: 'Anggaran Bulanan',
    tags: ['keuangan'],
    folderId: 'r-keu',
    props: [{ k: 'alias', v: 'Budget' }],
    blocks: [makeBlock({ content: 'Rencana hemat gaji dan tabungan bulanan.' })],
  });
  const nB = makeNote({
    title: 'Catatan Belanja',
    tags: ['keuangan'],
    folderId: 'r-keu',
    blocks: [makeBlock({ content: 'Sesuai dengan [[Budget]] kita menabung setiap bulan dari gaji dan hemat pengeluaran.' })],
  });
  const nC = makeNote({
    title: 'Investasi Saham',
    tags: ['keuangan'],
    folderId: 'r-keu',
    blocks: [makeBlock({ content: 'Tips hemat uang gaji bulanan untuk tabungan investasi reksa dana dan anggaran keluarga.' })],
  });
  const nYatim = makeNote({
    title: 'Resep Nasi Goreng',
    tags: ['masak'],
    folderId: 'r-pribadi',
    blocks: [makeBlock({ content: 'Bawang merah, kecap manis, telur orak arik.' })],
  });
  const nKunci = makeNote({
    title: 'Brankas PIN',
    tags: ['keuangan'],
    folderId: 'r-keu',
    blocks: [makeBlock({ content: 'Lihat [[Budget]] rahasia.' })],
  });
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ [nKunci.id]: { salt: 'aa', hash: 'bb' } }));

  const ruangList = [{ id: 'r-keu', nama: 'Keuangan', parentId: null }, { id: 'r-pribadi', nama: 'Pribadi', parentId: null }];
  const g = bangunDataGraf([nA, nB, nC, nYatim, nKunci], { ruangList, tampilSemantik: true, ambangSemantik: 0.25 });

  assert.equal(g.nodes.length, 4, 'catatan terkunci tidak masuk graf');
  assert.equal(g.jumlahWikilink, 1, 'wikilink lewat alias [[Budget]] terdeteksi');
  assert.ok(g.jumlahSemantik >= 1, 'tepi kemiripan semantik AI terbentuk otomatis');
  assert.ok(g.nodes.find(x => x.id === nYatim.id)?.yatim === true, 'catatan yatim ditandai akurat');

  const gYatim = bangunDataGraf([nA, nB, nC, nYatim], { ruangList, hanyaYatim: true, tampilSemantik: false });
  assert.ok(gYatim.nodes.some(x => x.id === nYatim.id));
  assert.ok(!gYatim.nodes.some(x => x.id === nA.id));

  const gTag = bangunDataGraf([nA, nB, nC, nYatim], { ruangList, filterTag: 'masak' });
  assert.equal(gTag.nodes.length, 1);
  assert.equal(gTag.nodes[0].id, nYatim.id);
});

/* C3.12 · Mesin Mindmap Instan dari Outline Catatan */
await uji('C3.12 Mindmap Instan: pohon H1-H3 + daftar/to-do, lipat cabang, & render SVG ekspor', () => {
  const n = makeNote({
    title: 'Peluncuran Aplikasi',
    blocks: [
      makeBlock({ id: 'b1', type: 'heading', content: 'Persiapan', meta: { level: 1 } }),
      makeBlock({ id: 'b2', type: 'bullet', content: 'Desain antarmuka' }),
      makeBlock({ id: 'b3', type: 'todo', content: 'Uji di Android', meta: { checked: true } }),
      makeBlock({ id: 'b4', type: 'heading', content: 'Pemasaran', meta: { level: 1 } }),
      makeBlock({ id: 'b5', type: 'heading', content: 'Media Sosial', meta: { level: 2 } }),
      makeBlock({ id: 'b6', type: 'bullet', content: 'Video demo 30 detik' }),
    ],
  });

  const pohon = bangunPohonOutline(n);
  assert.equal(pohon.label, 'Peluncuran Aplikasi');
  assert.equal(pohon.children.length, 2);
  assert.equal(pohon.children[0].children.length, 2);

  const penuh = renderSvgMindmapInteraktif(pohon);
  assert.ok(penuh.svg.includes('<svg') && penuh.svg.includes('☑ Uji di Android'));
  assert.equal(penuh.jumlahSimpul, 7);

  /* Lipat cabang pertama -> jumlah simpul terlihat berkurang & tampil lencana +2 */
  const terlipat = new Set([pohon.children[0].id]);
  const ringkas = renderSvgMindmapInteraktif(pohon, { terlipat, modeEkspor: true });
  assert.equal(ringkas.jumlahSimpul, 5);
  assert.ok(ringkas.svg.includes('+2'));
});

/* C3.13 · Mesin Pengenal Entitas Otomatis (Smart Entity Extractor) */
await uji('C3.13 Smart Entity Extractor: tanggal, nominal+total, email, telepon, URL, & resi', () => {
  const n = makeNote({
    title: 'Pesanan Laptop & Jadwal',
    blocks: [
      makeBlock({ content: 'Rapat pengiriman pada 25 Des 2026 jam 14:30 dan cek ulang 2026-12-28.' }),
      makeBlock({ content: 'Harga laptop Rp 12.500.000, ongkir 45rb, garansi $50.' }),
      makeBlock({ content: 'Hubungi cs@tokohara.id atau 0812-3456-7890 di https://tokohara.id/track' }),
      makeBlock({ content: 'Nomor invoice INV-2026-8841 dan resi SPXID049281746.' }),
    ],
  });

  const ent = ekstrakEntitasCatatan(n, new Date('2026-12-11T08:00:00Z'));
  assert.ok(ent.tanggal.some(t => t.iso === '2026-12-25' && t.jam === '14:30'));
  assert.ok(ent.tanggal.some(t => t.iso === '2026-12-28'));
  assert.equal(ent.totalNominalIdr, 12545000);
  assert.ok(ent.nominal.some(u => u.unit === 'USD' && u.nilai === 50));
  assert.deepEqual(ent.email.map(e => e.nilai), ['cs@tokohara.id']);
  assert.deepEqual(ent.telepon.map(p => p.nilai), ['081234567890']);
  assert.deepEqual(ent.url.map(u => u.nilai), ['https://tokohara.id/track']);
  assert.ok(ent.resi.some(r => r.nilai === 'INV-2026-8841'));
  assert.ok(ent.resi.some(r => r.nilai === 'SPXID049281746'));
});

console.log(`\n✓ Semua ${lulus} pengujian Catatan V3 Bagian 2 (C3.10–C3.13) LULUS.`);
