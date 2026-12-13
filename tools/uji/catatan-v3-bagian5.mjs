/* Uji Regresi Catatan V3 Bagian 5 (C3.26–C3.30):
   - C3.26 Time-Blocking & Daily Planner (sinkron state.blokKalender + deteksi benturan + privasi To-Do)
   - C3.27 Tugas Berulang (harian/mingguan/bulanan aman akhir bulan), Prioritas P1-P3, & Sub-Tugas
   - C3.28 Pomodoro & Deep Work Timer Terikat Catatan (catat & ringkas jam kerja + privasi vault)
   - C3.29 Jurnal Cerdas (Mood & Energi, SVG tren mood, & "On This Day" hormati catatan terkunci)
   - C3.30 Active Recall Cloze Deletion {{...}} / {{...::petunjuk}}, SRS SM-2, & Cornell Notes */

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
  getElementById: () => null,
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
const { tambahBlokWaktu, blokHariIni, daftarTodoTerbukaVault, hapusBlokWaktu } = await imp('docs/notes/time-blocking.js');
const {
  hitungTenggatBerikutnya, aturPrioritasTugas, aturUlangTugas,
  selesaikanTugasBerulang, tambahSubTugas, toggleSubTugas, kumpulkanTugasPro,
} = await imp('docs/notes/tugas-lanjutan.js');
const { catatSesiFokus, ringkasJamKerja, ringkasJamKerjaVault } = await imp('docs/notes/pomodoro-catatan.js');
const { catatMoodCatatan, dataTrenMood, renderSvgTrenMood, cariOnThisDay } = await imp('docs/notes/jurnal-cerdas.js');
const { ekstrakKartuCloze, kirimClozeKeSrs, buatCatatanCornell } = await imp('docs/notes/belajar-cloze.js');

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

uji('C3.26 Time-Blocking & Daily Planner: sinkron state.blokKalender, benturan, & privasi To-Do', () => {
  state.blokKalender = [];
  state.acaraKalender = [];
  const r1 = tambahBlokWaktu({ tanggal: '2026-08-10', mulaiMenit: 540, durasiMenit: 60, judul: 'Desain UI' });
  assert.equal(r1.benturan.length, 0);
  const r2 = tambahBlokWaktu({ tanggal: '2026-08-10', mulaiMenit: 570, durasiMenit: 60, judul: 'Rapat Tim' });
  assert.ok(r2.benturan.length >= 1, 'Benturan jam 09:30 dengan 09:00-10:00 harus terdeteksi');
  assert.equal(blokHariIni('2026-08-10').length, 2);
  assert.equal(hapusBlokWaktu(r2.blok.id), true);
  assert.equal(blokHariIni('2026-08-10').length, 1);

  localStorage.setItem('hara.v1.kunci', JSON.stringify({ nLock: { salt: 'a', hash: 'b' } }));
  const todos = daftarTodoTerbukaVault([
    { id: 'nOpen', title: 'Kerja', blocks: [{ id: 'b1', type: 'todo', content: 'Kirim laporan', meta: { checked: false } }] },
    { id: 'nLock', title: 'Rahasia', blocks: [{ id: 'b2', type: 'todo', content: 'Rahasia', meta: { checked: false } }] },
  ]);
  assert.equal(todos.length, 1);
  assert.equal(todos[0].noteId, 'nOpen');
  localStorage.clear();
});

uji('C3.27 Tugas Pro: berulang (harian/mingguan/bulanan akhir bulan), P1-P3, & sub-tugas', () => {
  assert.equal(hitungTenggatBerikutnya('2026-01-31', 'bulanan'), '2026-02-28');
  assert.equal(hitungTenggatBerikutnya('2026-06-10', 'mingguan'), '2026-06-17');
  assert.equal(hitungTenggatBerikutnya('2026-06-10', 'harian'), '2026-06-11');

  const note = {
    id: 'nT', title: 'Rutin', updatedAt: 0,
    blocks: [{ id: 'td1', type: 'todo', content: 'Bayar tagihan listrik', meta: { checked: false } }],
  };
  assert.equal(aturPrioritasTugas(note, 'td1', 'P1'), true);
  assert.equal(aturUlangTugas(note, 'td1', 'bulanan', '2026-01-31'), true);
  const sub = tambahSubTugas(note, 'td1', 'Cek meteran');
  assert.ok(sub);
  assert.equal(toggleSubTugas(note, 'td1', sub.id), true);
  assert.equal(note.blocks[0].meta.sub[0].done, true);

  const hasil = selesaikanTugasBerulang(note, 'td1');
  assert.equal(hasil.diulang, true);
  assert.equal(hasil.tenggatBaru, '2026-02-28');
  assert.equal(hasil.selesaiKali, 1);
  assert.equal(note.blocks[0].meta.checked, false, 'Tugas berulang harus terbuka lagi untuk siklus baru');
  assert.equal(note.blocks[0].meta.sub[0].done, false, 'Sub-tugas di-reset untuk siklus baru');

  const daftar = kumpulkanTugasPro([note], { prio: 'P1', hanyaUlang: true });
  assert.equal(daftar.length, 1);
});

uji('C3.28 Pomodoro & Deep Work Timer Terikat Catatan: catat & ringkas jam kerja + privasi', () => {
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ pLock: { salt: 'x', hash: 'y' } }));
  const n1 = { id: 'p1', title: 'Proyek Hara', blocks: [], updatedAt: 0 };
  const nLock = { id: 'pLock', title: 'Rahasia', blocks: [], sesiFokus: [{ at: 1, menit: 999, label: 'X' }] };
  catatSesiFokus(n1, 25, 'Pomodoro 25/5');
  catatSesiFokus(n1, 50, 'Deep Work');
  const r = ringkasJamKerja(n1);
  assert.equal(r.sesi, 2);
  assert.equal(r.totalMenit, 75);
  assert.equal(r.jam, 1);
  assert.equal(r.menit, 15);
  const v = ringkasJamKerjaVault([n1, nLock]);
  assert.equal(v.totalMenit, 75, 'Catatan terkunci tidak boleh masuk ringkasan vault');
  localStorage.clear();
});

uji('C3.29 Jurnal Cerdas: Mood & Energi, Grafik SVG Tren, & On This Day hormati privasi', () => {
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ jLock: { salt: 'x', hash: 'y' } }));
  const j1 = { id: 'j1', title: 'Jurnal · 15 Juni 2025', blocks: [{ type: 'paragraph', content: 'Liburan seru' }], updatedAt: 0 };
  const j2 = { id: 'j2', title: 'Jurnal · 15 Juni 2026', blocks: [], updatedAt: 0 };
  const jLock = { id: 'jLock', title: 'Jurnal · 15 Juni 2024', blocks: [{ type: 'paragraph', content: 'Rahasia' }], updatedAt: 0 };
  catatMoodCatatan(j1, 4, 4);
  catatMoodCatatan(j2, 5, 5);
  const tren = dataTrenMood([j1, j2, jLock]);
  assert.equal(tren.length, 2);
  const svg = renderSvgTrenMood(tren);
  assert.ok(svg.includes('<svg') && svg.includes('<polyline'));

  const otd = cariOnThisDay([j1, j2, jLock], new Date(2026, 5, 15));
  assert.equal(otd.length, 1);
  assert.equal(otd[0].id, 'j1');
  assert.equal(otd[0].selisihTahun, 1);
  localStorage.clear();
});

uji('C3.30 Active Recall Cloze {{...}} / {{...::petunjuk}}, SRS SM-2, & Cornell Notes', () => {
  const note = {
    id: 'nBio', title: 'Biologi Sel',
    blocks: [
      { type: 'paragraph', content: 'Organel penghasil ATP adalah {{mitokondria::pembangkit energi}} yang memiliki {{membran ganda}}.' },
    ],
  };
  const kartu = ekstrakKartuCloze(note);
  assert.equal(kartu.length, 2);
  assert.equal(kartu[0].jawaban, 'mitokondria');
  assert.ok(kartu[0].pertanyaan.includes('[pembangkit energi]') && kartu[0].pertanyaan.includes('membran ganda'));
  assert.equal(kartu[1].jawaban, 'membran ganda');
  assert.ok(kartu[1].pertanyaan.includes('[ …… ]') && kartu[1].pertanyaan.includes('mitokondria'));

  state.ujian = [];
  const res1 = kirimClozeKeSrs(note);
  assert.equal(res1.ditambah, 2);
  assert.equal(state.ujian.length, 1);
  const res2 = kirimClozeKeSrs(note);
  assert.equal(res2.ditambah, 0, 'Tidak boleh ada duplikat kartu saat kirim ulang ke SRS');

  state.notes = [];
  const cornell = buatCatatanCornell('Fisika Kuantum');
  assert.equal(cornell.title, 'Fisika Kuantum');
  assert.ok(cornell.blocks.some(b => b.type === 'columns' && b.meta?.rasio === '35-65'));
});

console.log(`\nCatatan V3 Bagian 5: ${lulus}/5 lulus`);
