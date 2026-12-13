/* Uji Regresi Catatan V3 Bagian 3 (C3.14–C3.16):
   - C3.14 Spreadsheet V2 (IF, ROUND, ABS, FLOOR, CEIL, SUMIF, COUNTIF, CONCAT, DATEDIF) & Summary Footer
   - C3.15 Mesin Query Dinamis Inline (/query) untuk catatan & tugas + privasi catatan terkunci
   - C3.16 Linked Properties & Rollup (progres tugas % & total properti numerik + privasi catatan terkunci) */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

/* Minimal browser mocks for Node ESM */
const lsMap = new Map();
globalThis.localStorage = {
  getItem: k => (lsMap.has(k) ? lsMap.get(k) : null),
  setItem: (k, v) => lsMap.set(k, String(v)),
  removeItem: k => lsMap.delete(k),
  clear: () => lsMap.clear(),
};
globalThis.window = globalThis;
globalThis.document = {
  documentElement: { lang: 'id', setAttribute() {}, getAttribute: () => 'id' },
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

const { hitungTabel, ringkasanKolomTabel } = await imp('docs/notes/tabel-rumus.js');
const { blockToHtml, makeBlock, BLOCK_TYPES } = await imp('docs/notes/note-model.js');
const { evaluasiQuery, renderHtmlBlokQuery } = await imp('docs/notes/editor/blok-query.js');
const { hitungRollupCatatan } = await imp('docs/notes/relasi-rollup.js');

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

uji('C3.14 Spreadsheet V2: IF, ROUND, ABS, FLOOR, CEIL, SUMIF, COUNTIF, CONCAT, DATEDIF', () => {
  const rows = [
    ['Kategori', 'Angka', 'Tanggal', 'Hasil'],
    ['Makan', '15000', '2026-01-01', '=IF(B2>10000, "Mahal", "Hemat")'],
    ['Makan', '25000', '2026-01-11', '=DATEDIF(C2, C3, "D")'],
    ['Transpor', '-12.7', '2026-03-01', '=ABS(FLOOR(B4))'],
    ['Total Makan', '=SUMIF(A2:A4, "Makan", B2:B4)', '=COUNTIF(A2:A4, "Makan")', '=CONCAT(A2, "-", ROUND(3.14159, 2))'],
    ['Ceil', '=CEIL(2.1)', '=IF(B2=15000, 1, 0)', '=SUMIF(B2:B4, ">0")'],
  ];
  const h = hitungTabel(rows);
  assert.equal(h[1][3], 'Mahal');
  assert.equal(h[2][3], '10');
  assert.equal(h[3][3], '13');
  assert.equal(h[4][1], '40000');
  assert.equal(h[4][2], '2');
  assert.equal(h[4][3], 'Makan-3.14');
  assert.equal(h[5][1], '3');
  assert.equal(h[5][2], '1');
  assert.equal(h[5][3], '40000');
});

uji('C3.14 Summary Footer otomatis (ringkasanKolomTabel + HTML tfoot.tbl-foot)', () => {
  const rows = [
    ['Item', 'Biaya'],
    ['Kopi', '20000'],
    ['Buku', '80000'],
  ];
  const ring = ringkasanKolomTabel(rows);
  assert.equal(ring[0], null);
  assert.equal(ring[1].jumlah, 100000);
  assert.equal(ring[1].rata, 50000);
  const html = blockToHtml(makeBlock({ type: 'table', meta: { rows } }));
  assert.ok(html.includes('<tfoot class="tbl-foot">'), 'Summary footer tfoot harus ter-render');
  assert.ok(html.includes('∑ 100000'), 'Total kolom harus tampil di footer');
});

uji('C3.15 Mesin Query Dinamis (/query): filter catatan, tugas, & privasi catatan terkunci', () => {
  assert.ok(BLOCK_TYPES.includes('query'), 'Tipe blok query harus terdaftar di BLOCK_TYPES');
  /* Kunci catatan rahasia lewat localStorage hara.v1.kunci */
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ nSecret: { salt: 'a', hash: 'b' } }));
  const notes = [
    {
      id: 'n1', title: 'Rencana Q4', tags: ['kerja/proyek'], folderId: 'kerja', updatedAt: 200,
      props: [{ k: 'status', v: 'Sedang dikerjakan' }],
      blocks: [
        { id: 'b1', type: 'todo', content: 'Finalisasi desain', meta: { checked: false } },
        { id: 'b2', type: 'todo', content: 'Kirim proposal', meta: { checked: true } },
      ],
    },
    {
      id: 'n2', title: 'Belanja Rumah', tags: ['pribadi'], folderId: 'pribadi', updatedAt: 300,
      props: [{ k: 'status', v: 'Selesai' }],
      blocks: [{ id: 'b3', type: 'todo', content: 'Beli beras', meta: { checked: false } }],
    },
    {
      id: 'nSecret', title: 'Rahasia Q4', tags: ['kerja/proyek'], folderId: 'kerja', updatedAt: 400,
      props: [{ k: 'status', v: 'Sedang dikerjakan' }],
      blocks: [{ id: 'b4', type: 'todo', content: 'PIN brankas', meta: { checked: false } }],
    },
  ];
  const resCat = evaluasiQuery({ sumber: 'catatan', tag: 'kerja', propK: 'status', propV: 'Sedang' }, notes, { kecualikanNoteId: null });
  assert.equal(resCat.items.length, 1);
  assert.equal(resCat.items[0].noteId, 'n1', 'Catatan terkunci nSecret tidak boleh bocor ke query');

  const resTugas = evaluasiQuery({ sumber: 'tugas', tag: 'kerja', statusTugas: 'belum' }, notes, { kecualikanNoteId: null });
  assert.equal(resTugas.items.length, 1);
  assert.equal(resTugas.items[0].judul, 'Finalisasi desain');

  const html = renderHtmlBlokQuery({ sumber: 'catatan', tag: 'kerja' });
  assert.ok(html.includes('data-qry-ed') && html.includes('data-qry-refresh'));
  localStorage.clear();
});

uji('C3.16 Linked Properties & Rollup: progres tugas % + jumlah properti numerik + privasi', () => {
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ childLock: { salt: 'a', hash: 'b' } }));
  const induk = {
    id: 'p1', title: 'Proyek Aplikasi', props: [{ k: 'status', v: 'Sedang dikerjakan' }],
    blocks: [{ id: 't0', type: 'todo', content: 'Kickoff', meta: { checked: true } }],
  };
  const anak1 = {
    id: 'c1', title: 'Modul UI', props: [{ k: 'proyek', v: '[[Proyek Aplikasi]]' }, { k: 'biaya', v: 'Rp 2.500.000' }],
    blocks: [
      { id: 't1', type: 'todo', content: 'Wireframe', meta: { checked: true } },
      { id: 't2', type: 'todo', content: 'Implementasi', meta: { checked: false } },
    ],
  };
  const anak2 = {
    id: 'c2', title: 'Modul API', props: [{ k: 'relasi', v: 'Proyek Aplikasi' }, { k: 'biaya', v: 'Rp 1.500.000' }],
    blocks: [{ id: 't3', type: 'todo', content: 'Deploy', meta: { checked: true } }],
  };
  const anakKunci = {
    id: 'childLock', title: 'Modul Rahasia', props: [{ k: 'proyek', v: 'Proyek Aplikasi' }, { k: 'biaya', v: 'Rp 99.000.000' }],
    blocks: [{ id: 't4', type: 'todo', content: 'Rahasia', meta: { checked: false } }],
  };

  const r = hitungRollupCatatan(induk, [induk, anak1, anak2, anakKunci]);
  assert.equal(r.punyaRelasi, true);
  assert.equal(r.terkait.length, 2, 'Anak terkunci harus diabaikan');
  assert.equal(r.tugas.total, 4);
  assert.equal(r.tugas.selesai, 3);
  assert.equal(r.tugas.persen, 75);
  const biaya = r.numerik.find(x => x.kunci === 'biaya');
  assert.ok(biaya, 'Rollup properti biaya harus dihitung');
  assert.equal(biaya.total, 4000000);
  localStorage.clear();
});

console.log(`\nCatatan V3 Bagian 3: ${lulus}/4 lulus`);
