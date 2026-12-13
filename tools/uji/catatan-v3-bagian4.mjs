/* Uji Regresi Catatan V3 Bagian 4 (C3.17–C3.25):
   - C3.17 Habit Tracker (streak & heatmap) + Progress Bar
   - C3.18 Tab Bersarang & Timeline Kronologis
   - C3.19 Rich Cards (Skala Resep otomatis & Patungan Split Bill)
   - C3.20 Code Sandbox (Sanitasi anti-XSS SVG/HTML, Pohon JSON, Diff Baris)
   - C3.21 Split-View (filter kandidat & privasi catatan terkunci)
   - C3.22 Presentasi Slide Otomatis (pecah per Heading/--- & Speaker Notes)
   - C3.23 Text Expander & Snippet Pribadi (variabel dinamis & CRUD)
   - C3.24 Writing Coach & Komentar Margin (analisis keterbacaan lokal & komentar)
   - C3.25 Diff Kata & Pulihkan 1 Blok Selektif */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const lsMap = new Map();
globalThis.localStorage = {
  getItem: k => (lsMap.has(k) ? lsMap.get(k) : null),
  setItem: (k, v) => lsMap.set(k, String(v)),
  removeItem: k => lsMap.delete(k),
  clear: () => lsMap.clear(),
};
globalThis.window = {
  ...globalThis,
  addEventListener() {},
  removeEventListener() {},
  getSelection: () => null,
};
globalThis.document = {
  documentElement: { lang: 'id', setAttribute() {}, getAttribute: () => 'id' },
  body: { classList: { toggle() {}, add() {}, remove() {} } },
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({
    innerHTML: '',
    children: [],
    classList: { contains: () => false, add() {}, remove() {} },
    getAttribute: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  }),
};

const appSrc = fs.readFileSync('docs/app.js', 'utf8');
const ver = (appSrc.match(/\?v=([0-9]+)/) || ['', ''])[1];
const imp = p => import(pathToFileURL(p).href + (ver ? `?v=${ver}` : ''));

const { state } = await imp('docs/core/store.js');
const { BLOCK_TYPES, makeBlock, blockToHtml, plainText } = await imp('docs/notes/note-model.js');
const { hitungStreak, tanggalIsoOffset, ringkasHabit, hitungPersenProgress } = await imp('docs/notes/editor/blok-habit-progress.js');
const { renderHtmlBlokTabs, renderHtmlBlokTimeline } = await imp('docs/notes/editor/blok-tabs-timeline.js');
const { skalakanBahan, hitungPatungan } = await imp('docs/notes/editor/blok-kartu-kaya.js');
const { sanitasiPratinjauAman, hitungDiffBaris, renderHasilSandbox } = await imp('docs/notes/editor/blok-sandbox.js');
const { kandidatCatatanSplit } = await imp('docs/notes/split-view.js');
const { bangunSlideDariCatatan } = await imp('docs/notes/presentasi.js');
const { simpanSnippetPribadi, cocokkanExpander } = await imp('docs/notes/text-expander.js');
const { analisisTulisanLokal, tambahKomentarMargin, hapusKomentarMargin } = await imp('docs/notes/writing-coach.js');
const { diffKata, renderDiffKataHtml, pulihkanSatuBlok } = await imp('docs/notes/riwayat-diff.js');

let lulus = 0;
function uji(nama, fn) {
  try {
    fn();
    console.log('ok  ', nama);
    lulus++;
  } catch (e) {
    console.error('GAGAL', nama, '→', e.message);
    process.exitCode = 1;
  }
}

uji('C3.17 Habit Tracker (streak & heatmap) & Progress Bar + registrasi BLOCK_TYPES', () => {
  for (const t of ['habit', 'progress', 'tabs', 'timeline', 'richcard', 'sandbox']) {
    assert.ok(BLOCK_TYPES.includes(t), `Tipe blok ${t} harus terdaftar`);
  }
  const acuan = new Date(2026, 5, 10);
  const cek = {
    [tanggalIsoOffset(0, acuan)]: true,
    [tanggalIsoOffset(-1, acuan)]: true,
    [tanggalIsoOffset(-2, acuan)]: true,
  };
  assert.equal(hitungStreak(cek, acuan), 3);
  const ring = ringkasHabit({ hari: 7, items: [{ id: 'h1', nama: 'Lari', cek }] }, acuan);
  assert.equal(ring.streakMaks, 3);
  assert.equal(ring.perItem[0].hitung, 3);
  assert.equal(hitungPersenProgress({ nilai: 45, target: 90 }), 50);
  const html = blockToHtml(makeBlock({ type: 'habit', meta: { judul: 'Rutin', hari: 7, items: [{ id: 'h1', nama: 'Baca', cek }] } }));
  assert.ok(html.includes('b-habit') && html.includes('data-hb-cek'));
});

uji('C3.18 Tab Bersarang (/tabs) & Timeline Kronologis (/timeline) + plainText', () => {
  const htmlTabs = renderHtmlBlokTabs({ aktif: 1, tabs: [{ judul: 'A', isi: 'Satu' }, { judul: 'B', isi: 'Dua' }] });
  assert.ok(htmlTabs.includes('data-tb-pane="0"') && htmlTabs.includes('data-tb-pane="1"'));
  const htmlTl = renderHtmlBlokTimeline({ judul: 'Rilis', items: [{ tanggal: 'Jan', judul: 'Beta', catatan: 'Uji', status: 'selesai' }] });
  assert.ok(htmlTl.includes('tl-selesai') && htmlTl.includes('Beta'));
  const txt = plainText({
    title: 'Uji',
    blocks: [
      makeBlock({ type: 'tabs', meta: { tabs: [{ judul: 'TabX', isi: '<b>KontenUnik</b>' }] } }),
      makeBlock({ type: 'timeline', meta: { judul: 'Jadwal', items: [{ tanggal: 'Mei', judul: 'Luncur', catatan: 'Siap', status: 'proses' }] } }),
    ],
  });
  assert.ok(txt.includes('KontenUnik') && txt.includes('Luncur'));
});

uji('C3.19 Rich Cards: skala bahan resep otomatis & kalkulasi patungan (split bill)', () => {
  const skala = skalakanBahan('200 g tepung\n1.5 sdm gula\ngaram secukupnya', 2, 4);
  assert.equal(skala[0], '400 g tepung');
  assert.equal(skala[1], '3 sdm gula');
  assert.equal(skala[2], 'garam secukupnya');

  const bill = hitungPatungan({ jenis: 'patungan', orang: 4, pajak: 10, tagihan: 'Sate: 120rb\nMinum: 80000' });
  assert.equal(bill.subtotal, 200000);
  assert.equal(bill.nilaiPajak, 20000);
  assert.equal(bill.total, 220000);
  assert.equal(bill.perOrang, 55000);
});

uji('C3.20 Code Sandbox: sanitasi ketat anti-XSS SVG/HTML, JSON Tree, & Diff Baris', () => {
  const kotor = '<svg><script>alert(1)</script><rect onclick="evil()" /><a href="javascript:alert(2)">x</a></svg>';
  const bersih = sanitasiPratinjauAman(kotor);
  assert.ok(!bersih.includes('<script'), 'Script harus dihapus');
  assert.ok(!/onclick/i.test(bersih), 'Event handler inline harus dihapus');
  assert.ok(!/javascript:/i.test(bersih), 'URL javascript: harus dinetralkan');

  const jsonHtml = renderHasilSandbox({ mode: 'json', kodeA: '{"nama":"Hara","versi":3}' });
  assert.ok(jsonHtml.includes('sb-json') && jsonHtml.includes('Hara'));

  const diff = hitungDiffBaris('baris 1\nbaris lama', 'baris 1\nbaris baru');
  assert.ok(diff.some(d => d.op === '-' && d.t === 'baris lama'));
  assert.ok(diff.some(d => d.op === '+' && d.t === 'baris baru'));
});

uji('C3.21 Split-View: kandidat catatan mengecualikan catatan aktif & catatan terkunci', () => {
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ nLock: { salt: 'x', hash: 'y' } }));
  state.notes = [
    { id: 'nMain', title: 'Utama', updatedAt: 100, blocks: [] },
    { id: 'nRef', title: 'Referensi Riset', updatedAt: 200, blocks: [] },
    { id: 'nLock', title: 'Rahasia Riset', updatedAt: 300, blocks: [] },
  ];
  const kand = kandidatCatatanSplit('nMain', 'riset');
  assert.equal(kand.length, 1);
  assert.equal(kand[0].id, 'nRef', 'Catatan terkunci tidak boleh tampil di Split-View');
  localStorage.clear();
});

uji('C3.22 Mesin Presentasi: pecah slide otomatis per Heading & Divider + Speaker Notes', () => {
  const note = {
    title: 'Deck Produk',
    blocks: [
      makeBlock({ type: 'paragraph', content: 'Pembuka singkat' }),
      makeBlock({ type: 'quote', content: 'Ingat senyum saat membuka' }),
      makeBlock({ type: 'heading', content: 'Masalah Utama', meta: { level: 2 } }),
      makeBlock({ type: 'bullet', content: 'Poin A' }),
      makeBlock({ type: 'divider' }),
      makeBlock({ type: 'paragraph', content: 'Terima kasih!' }),
    ],
  };
  const slides = bangunSlideDariCatatan(note);
  assert.equal(slides.length, 3);
  assert.equal(slides[0].judul, 'Deck Produk');
  assert.equal(slides[0].notes[0], 'Ingat senyum saat membuka');
  assert.equal(slides[1].judul, 'Masalah Utama');
});

uji('C3.23 Text Expander & Snippet Pribadi: pemicu bawaan, custom, & variabel dinamis', () => {
  const now = new Date(2026, 6, 15, 9, 30);
  const resTgl = cocokkanExpander('Halo ;tgl ', { now, judul: 'Memo' });
  assert.ok(resTgl && resTgl.pemicu === ';tgl' && resTgl.hasil.includes('2026'));

  simpanSnippetPribadi([{ pemicu: ';salam', isi: 'Hormat saya dari {{judul}}' }]);
  const resCustom = cocokkanExpander('Penutup ;salam ', { now, judul: 'Laporan Q3' });
  assert.ok(resCustom && resCustom.hasil === 'Hormat saya dari Laporan Q3');
  localStorage.clear();
});

uji('C3.24 Writing Coach & Komentar Margin: analisis keterbacaan lokal & tambah/hapus komentar', () => {
  const teks = 'Hara berjalan lokal. Hara sangat cepat. Hara menjaga privasi data pengguna setiap hari.';
  const st = analisisTulisanLokal(teks, 100);
  assert.equal(st.jmlKalimat, 3);
  assert.ok(st.jmlKata >= 13);
  assert.ok(st.berulang.some(x => x.kata === 'hara' && x.hitung === 3));

  const n = { id: 'nW', title: 'Esai', blocks: [], updatedAt: 0 };
  const km = tambahKomentarMargin(n, 'Perkuat paragraf kedua');
  assert.ok(km && n.komentar.length === 1);
  assert.equal(hapusKomentarMargin(n, km.id), true);
  assert.equal(n.komentar.length, 0);
});

uji('C3.25 Diff Kata & Pulihkan 1 Blok Selektif', () => {
  const ops = diffKata('Saya suka kopi hitam', 'Saya suka teh hijau');
  assert.ok(ops.some(x => x.op === '-' && x.w === 'kopi'));
  assert.ok(ops.some(x => x.op === '+' && x.w === 'teh'));
  const html = renderDiffKataHtml('lama satu', 'baru satu');
  assert.ok(html.includes('<del class="tt-del">lama</del>') && html.includes('<ins class="tt-ins">baru</ins>'));

  const note = {
    id: 'nD', title: 'Doc', updatedAt: 0,
    blocks: [
      { id: 'b1', type: 'paragraph', content: 'Sekarang', meta: {} },
      { id: 'b2', type: 'paragraph', content: 'Tetap utuh', meta: {} },
    ],
  };
  pulihkanSatuBlok(note, { id: 'b1', type: 'paragraph', content: 'Versi Lama', meta: {} });
  assert.equal(note.blocks[0].content, 'Versi Lama');
  assert.equal(note.blocks[1].content, 'Tetap utuh', 'Blok lain tidak boleh terganggu');
});

console.log(`\nCatatan V3 Bagian 4: ${lulus}/9 lulus`);
