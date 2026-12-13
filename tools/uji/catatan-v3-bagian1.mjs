/* Suite Uji Regresi Catatan V3 — Bagian 1 (C3.1–C3.9)
   Menjalankan pengujian unit & DOM nyata atas seluruh 9 fitur prioritas 1. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

/* Siapkan lingkungan DOM + storage minimal sebelum memuat modul Hara */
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

const { state } = await import(`../../docs/core/store.js${qv}`);
const { BLOCK_TYPES, makeNote, makeBlock, blockToHtml, elToBlock, plainText } = await import(`../../docs/notes/note-model.js${qv}`);
const { evaluasiDokumenCalc, parseAngkaPintar } = await import(`../../docs/notes/editor/blok-calc.js${qv}`);
const { parseDataChart, dataChartDariTabel, renderSvgChart } = await import(`../../docs/notes/editor/blok-chart.js${qv}`);
const { parseFlowchart, renderSvgDiagram, TEMPLAT_DIAGRAM } = await import(`../../docs/notes/editor/blok-diagram.js${qv}`);
const { renderHtmlBlokKolom, normalRasioKolom } = await import(`../../docs/notes/editor/blok-kolom.js${qv}`);
const { tanyaVault, ekstrakNominalUang, deteksiNiatTanya } = await import(`../../docs/notes/tanya-vault.js${qv}`);
const {
  ringkasCatatanTldr, ubahKeNotulenPoin, ekstrakTugasDariCatatan,
  rapikanEjaanDanStruktur, sarankanJudulDanTag, ekstrakKartuBelajarDariCatatan,
} = await import(`../../docs/notes/asisten-tulis.js${qv}`);
const {
  tangkapCepat, daftarInbox, jumlahInbox, triageKeRuang, triageGabungKeCatatan, triageSelesai,
} = await import(`../../docs/notes/inbox-cerdas.js${qv}`);
const {
  aliasCatatan, panelBalik, panelRujukan, tautkanSemuaSebutan,
} = await import(`../../docs/notes/panels.js${qv}`);
const { saringSlash } = await import(`../../docs/notes/menus/slash.js${qv}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('Catatan V3 — Bagian 1 (C3.1–C3.9):');

/* C3.1 · Mesin RAG Lokal "Tanya Vault" */
await uji('C3.1 RAG Tanya Vault: agregasi nominal uang, tugas terbuka, & sitasi blok', () => {
  const n1 = makeNote({
    title: 'Pengeluaran Oktober',
    tags: ['keuangan'],
    blocks: [
      makeBlock({ id: 'b-kopi', type: 'paragraph', content: 'Beli kopi susu Rp 28.000 dan makan siang 45rb di kantor.' }),
      makeBlock({ id: 'b-bensin', type: 'paragraph', content: 'Isi bensin motor 35rb pagi ini.' }),
    ],
  });
  const n2 = makeNote({
    title: 'Rencana Proyek Hara',
    tags: ['proyek'],
    blocks: [
      makeBlock({ id: 'b-t1', type: 'todo', content: 'Kirim laporan desain ke tim', meta: { checked: false } }),
      makeBlock({ id: 'b-t2', type: 'todo', content: 'Sudah selesai migrasi', meta: { checked: true } }),
    ],
  });
  const nTerkunci = makeNote({
    title: 'Rahasia Keuangan',
    blocks: [makeBlock({ id: 'b-lock', type: 'paragraph', content: 'Saldo rahasia Rp 999.000.000' })],
  });
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ [nTerkunci.id]: { salt: 'aa', hash: 'bb' } }));

  assert.equal(deteksiNiatTanya('Berapa total pengeluaran kopi dan bensin?'), 'nominal');
  assert.deepEqual(ekstrakNominalUang('kopi Rp 28.000 dan makan 45rb'), [28000, 45000]);

  const rUang = tanyaVault('Berapa total pengeluaran kopi makan bensin?', [n1, n2, nTerkunci]);
  assert.equal(rUang.niat, 'nominal');
  assert.equal(rUang.totalNominal, 108000);
  assert.ok(rUang.sitasi.length >= 2);
  assert.ok(rUang.sitasi.every(s => s.noteId !== nTerkunci.id), 'catatan terkunci tidak boleh bocor ke RAG');

  const rTugas = tanyaVault('Tugas apa yang belum selesai?', [n1, n2]);
  assert.equal(rTugas.niat, 'tugas');
  assert.ok(rTugas.sitasi.some(s => s.bid === 'b-t1'));
});

/* C3.2 · Asisten Penulisan Kontekstual Offline */
await uji('C3.2 Asisten Penulisan: TL;DR, notulen, ekstrak tugas, rapikan, judul/tag, & flashcard', () => {
  const n = makeNote({
    title: '',
    blocks: [
      makeBlock({ type: 'heading', content: 'Fotosintesis', meta: { level: 2 } }),
      makeBlock({ type: 'paragraph', content: 'Fotosintesis adalah proses tumbuhan mengubah cahaya matahari menjadi energi kimia dengan bantuan klorofil.' }),
      makeBlock({ type: 'paragraph', content: 'Tim sepakat meluncurkan versi baru pada bulan depan dengan performa lebih cepat.' }),
      makeBlock({ type: 'paragraph', content: 'Jangan lupa kirim ringkasan rapat ke Budi besok pagi dan cek anggaran proyek.' }),
      makeBlock({ type: 'paragraph', content: 'Mitokondria: organel sel yang berfungsi menghasilkan ATP melalui respirasi seluler.' }),
    ],
  });

  const tldr = ringkasCatatanTldr(n, 2);
  assert.equal(tldr.length, 2);

  const notulen = ubahKeNotulenPoin(n);
  assert.ok(notulen.keputusan.length >= 1, 'keputusan terdeteksi');
  assert.ok(notulen.tindakLanjut.length >= 1, 'tindak lanjut terdeteksi');

  const tugas = ekstrakTugasDariCatatan(n);
  assert.ok(tugas.some(t => /kirim ringkasan rapat/i.test(t)));

  const rapi = rapikanEjaanDanStruktur('halo   dunia ,ini  kalimat kedua.dan ketiga !');
  assert.equal(rapi, 'Halo dunia, ini kalimat kedua. Dan ketiga!');

  const meta = sarankanJudulDanTag(n);
  assert.equal(meta.judul, 'Fotosintesis');
  assert.ok(Array.isArray(meta.tags));

  const kartu = ekstrakKartuBelajarDariCatatan(n);
  assert.ok(kartu.length >= 2, 'minimal 2 kartu hafalan terekstrak');
});

/* C3.3 · Smart Inbox & Quick Capture + Triage */
await uji('C3.3 Smart Inbox: tangkap cepat, hitung lencana, triage ke ruang, gabung catatan, & selesai', () => {
  state.notes = [];
  const tujuan = makeNote({ title: 'Catatan Proyek', blocks: [makeBlock({ content: 'Awal' })] });
  state.notes.push(tujuan);

  const a = tangkapCepat({ teks: 'Ide fitur baru\nBaris dua', jenis: 'catatan' });
  const b = tangkapCepat({ teks: 'Beli kabel USB-C', jenis: 'todo' });
  const c = tangkapCepat({ teks: 'https://example.com/panduan', jenis: 'tautan' });
  assert.equal(jumlahInbox(), 3);
  assert.equal(b.blocks[0].type, 'todo');
  assert.equal(c.blocks[0].type, 'bookmark');

  assert.equal(triageSelesai(a.id), true);
  assert.equal(jumlahInbox(), 2);

  assert.equal(triageKeRuang(b.id, 'r-kerja'), true);
  assert.equal(b.folderId, 'r-kerja');
  assert.equal(jumlahInbox(), 1);

  assert.equal(triageGabungKeCatatan(c.id, tujuan.id), true);
  assert.equal(jumlahInbox(), 0);
  assert.ok(tujuan.blocks.some(x => x.type === 'bookmark'));
  assert.ok(c.deletedAt > 0);
});

/* C3.4 · Alias Catatan, Backlink Cerdas, & Tautkan Semua */
await uji('C3.4 Backlink & Unlinked Mentions: alias catatan + tombol & fungsi Tautkan Semua', () => {
  state.notes = [];
  const target = makeNote({
    title: 'Fisika Dasar',
    props: [{ k: 'alias', v: 'Fisdas, Fisika 1' }],
    blocks: [makeBlock({ content: 'Materi mekanika.' })],
  });
  const sumber1 = makeNote({
    title: 'Jadwal Kuliah',
    blocks: [makeBlock({ id: 'bs1', content: 'Hari Senin ada kelas Fisdas jam 8 pagi.' })],
  });
  const sumber2 = makeNote({
    title: 'Catatan Tugas',
    blocks: [makeBlock({ id: 'bs2', content: 'Kerjakan soal Fisika Dasar bab 2 sebelum Jumat.' })],
  });
  const sumberBacklink = makeNote({
    title: 'Ringkasan Semester',
    blocks: [makeBlock({ id: 'bs3', content: 'Lihat <span class="wl">[[Fisdas]]</span> untuk rumus.' })],
  });
  state.notes.push(target, sumber1, sumber2, sumberBacklink);

  assert.deepEqual(aliasCatatan(target), ['Fisdas', 'Fisika 1']);
  const htmlBalik = panelBalik(target);
  assert.ok(htmlBalik.includes('Ringkasan Semester'), 'backlink mengenali wikilink alias [[Fisdas]]');

  const htmlSebut = panelRujukan(target);
  assert.ok(htmlSebut.includes('data-sebut-taut-semua'), 'tombol Tautkan semua muncul saat >= 2 sebutan');
  assert.ok(htmlSebut.includes('Fisdas'));

  const nTaut = tautkanSemuaSebutan(target);
  assert.equal(nTaut, 2);
  assert.ok(sumber1.blocks[0].content.includes('[[Fisika Dasar|Fisdas]]'), 'alias ditautkan dengan label [[Judul|Alias]]');
  assert.ok(sumber2.blocks[0].content.includes('[[Fisika Dasar]]'));
});

/* C3.5 · Blok Kalkulator & Konverter Pintar (/calc) */
await uji('C3.5 Kalkulator Pintar (/calc): bahasa natural, persen, variabel, total, konversi, & aman tanpa eval', () => {
  const srcCalc = fs.readFileSync('docs/notes/editor/blok-calc.js', 'utf8');
  assert.equal(/\beval\s*\(|\bnew\s+Function\b/.test(srcCalc), false, 'tidak boleh memakai eval / Function');
  assert.equal(parseAngkaPintar('2.400.000'), 2400000);
  assert.equal(parseAngkaPintar('1,5jt'), 1500000);

  const doc = evaluasiDokumenCalc([
    'kopi 28rb + makan 45rb * 2',
    'gaji = 8jt',
    'tabung = 20% dari gaji',
    'sisa = gaji - tabung',
    '200rb + 10%',
    '10 km ke m',
    '100 c ke f',
    '$10 ke IDR',
    'total',
  ].join('\n'));

  assert.equal(doc.hasil[0].nilai, 118000);
  assert.equal(doc.hasil[2].nilai, 1600000);
  assert.equal(doc.hasil[3].nilai, 6400000);
  assert.equal(Math.round(doc.hasil[4].nilai), 220000);
  assert.equal(doc.hasil[5].nilai, 10000);
  assert.equal(doc.hasil[6].nilai, 212);
  assert.equal(doc.hasil[7].nilai, 162000);
  assert.ok(doc.hasil[8].nilai > 0);
});

/* C3.6 · Blok Grafik & Chart Otomatis (/chart) */
await uji('C3.6 Grafik Offline (/chart): parse data, baca dari tabel, & render 4 tipe SVG', () => {
  const items = parseDataChart('Makan: 850rb\nTransport: 320rb\nTabungan: 1.2jt');
  assert.equal(items.length, 3);
  assert.equal(items[2].nilai, 1200000);

  const dariTbl = dataChartDariTabel({
    rows: [['Kategori', 'Biaya'], ['Kopi', 'Rp 28.000'], ['Buku', 'Rp 120.000']],
  });
  assert.deepEqual(dariTbl, [{ label: 'Kopi', nilai: 28000 }, { label: 'Buku', nilai: 120000 }]);

  for (const tipe of ['bar', 'line', 'pie', 'progress']) {
    const svg = renderSvgChart({ tipe, items });
    assert.ok(svg.length > 80, `chart tipe ${tipe} menghasilkan markup`);
  }
});

/* C3.7 · Blok Diagram Offline (/diagram) */
await uji('C3.7 Diagram Offline (/diagram): Flowchart, Mindmap, Timeline, & Sequence SVG', () => {
  const fc = parseFlowchart(TEMPLAT_DIAGRAM.flowchart);
  assert.ok(fc.nodes.length >= 4 && fc.edges.length >= 4);
  for (const tipe of ['flowchart', 'mindmap', 'timeline', 'sequence']) {
    const svg = renderSvgDiagram(TEMPLAT_DIAGRAM[tipe], tipe);
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `diagram tipe ${tipe} merender SVG valid`);
  }
});

/* C3.8 · Multi-Kolom + Round-Trip note-model.js & Slash Menu */
await uji('C3.8 Multi-Kolom & Round-Trip note-model.js untuk calc/chart/diagram/columns + Slash Menu', () => {
  for (const t of ['calc', 'chart', 'diagram', 'columns']) {
    assert.ok(BLOCK_TYPES.includes(t), `BLOCK_TYPES memuat ${t}`);
  }
  assert.equal(normalRasioKolom('33-33-33'), '33-33-33');
  assert.equal(normalRasioKolom('ngaco'), '50-50');
  assert.ok(renderHtmlBlokKolom({ rasio: '35-65', kolom: ['Kiri', 'Kanan'] }).includes('Kanan'));

  const sampel = [
    makeBlock({ type: 'calc', meta: { teks: '10 + 5' } }),
    makeBlock({ type: 'chart', meta: { tipe: 'pie', judul: 'Anggaran', data: 'A: 10\nB: 20' } }),
    makeBlock({ type: 'diagram', meta: { tipe: 'timeline', kode: 'Q1: Mulai\nQ2: Rilis' } }),
    makeBlock({ type: 'columns', meta: { rasio: '33-33-33', kolom: ['Satu', 'Dua', 'Tiga'] } }),
  ];
  const wadah = document.createElement('div');
  for (const blk of sampel) {
    wadah.innerHTML = blockToHtml(blk);
    const el = wadah.firstElementChild;
    const balik = elToBlock(el);
    assert.equal(balik.type, blk.type);
    assert.deepEqual(balik.meta, blk.meta);
  }
  const nTest = makeNote({ title: 'Uji', blocks: sampel });
  const teksPolos = plainText(nTest);
  assert.ok(teksPolos.includes('15') && teksPolos.includes('Anggaran') && teksPolos.includes('Tiga'));

  for (const q of ['calc', 'chart', 'diagram', 'columns']) {
    assert.ok(saringSlash(q).some(x => x[3] === q), `Slash menu /${q} tersedia`);
  }
});

/* C3.9 · Kutipan PDF Tertaut Halaman & Studio Foto 1-Ketuk */
await uji('C3.9 Kutipan PDF tertaut halaman asal & Studio Foto 1-ketuk di gambar catatan', () => {
  const penampilSrc = fs.readFileSync('docs/notes/pdf/penampil.js', 'utf8');
  assert.ok(penampilSrc.includes('data-pdf="kutip"') && penampilSrc.includes('sisipKutipanPdf'), 'Penampil PDF punya aksi Kutip tertaut halaman');
  const tataSrc = fs.readFileSync('docs/notes/tata-gambar.js', 'utf8');
  assert.ok(tataSrc.includes('data-mfoto') && tataSrc.includes('foto/index.js'), 'Bilah gambar catatan punya tombol Edit di Studio Foto');
});

console.log(`\n✓ Semua ${lulus} pengujian Catatan V3 Bagian 1 (C3.1–C3.9) LULUS.`);
