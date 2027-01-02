/* Uji 24.1 — Workflow Kurikulum lintas-fitur (referensi → jadwal + checklist + widget):
   1. Pratinjau: heading catatan sumber menjadi sesi berurutan (Senin–Rabu),
      bentrok dengan agenda existing dinyatakan per sesi, nol tulisan.
   2. Sumber hilang/terkunci/ambigu/kosong dan tanggal rusak ditolak jujur.
   3. Sidik salah/kosong menolak penerapan; gerbang konfirmasi menahan.
   4. Penerapan sah: agenda per sesi + checklist bersumber + Top 3 terisi.
   5. Sumber berubah setelah pratinjau → sidik basi menolak, nol tulisan baru.
   6. Undo agen membalikkan agenda, checklist, dan slot Top 3. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

let panggilanFetch = 0;
globalThis.fetch = async () => { panggilanFetch += 1; throw new Error('jaringan dimatikan untuk uji 24.1'); };

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { state } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { jalankanTool, pilihKategoriToolRelevan, batalkanAksiAgenTerakhir } = await import(`../../docs/asisten/tools.js${q}`);
const { catatanTerlihat } = await import(`../../docs/asisten/rag-lokal.js${q}`);

console.log('=== UJI 24.1: WORKFLOW KURIKULUM LINTAS-FITUR ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

localStorage.clear();
const sumber = makeNote({
  title: 'Belajar Bahasa Jepang Dasar',
  blocks: [
    makeBlock({ type: 'paragraph', content: 'Catatan referensi utama kelas bahasa.' }),
    makeBlock({ type: 'heading', content: 'Hiragana' }),
    makeBlock({ type: 'heading', content: 'Kosakata Hari 1' }),
    makeBlock({ type: 'heading', content: 'Tata Dasar Sederhana' }),
  ],
});
state.notes = [sumber];
state.acaraKalender = [];
const rapat = await jalankanTool('kalender_tambah_agenda', { judul: 'Rapat Tim', tanggalIso: '2026-12-22' });
assert.equal(rapat.ok, true, rapat.teks);

let sidikSah = '';
let idChecklist = '';

/* U1 — Pratinjau murni. */
await uji('1. Pratinjau: 3 sesi berurutan, bentrok dinyatakan, nol tulisan', async () => {
  const r = await jalankanTool('kurikulum_rencana', { sumberJudul: 'Belajar Bahasa Jepang Dasar', mulaiIso: '2026-12-21', sesiPerHari: 1 });
  assert.equal(r.ok, true, r.teks);
  sidikSah = r.data.sidik;
  assert.ok(sidikSah, 'sidik pratinjau harus ada');
  assert.deepEqual(r.data.sesi.map(s => s.tanggalIso), ['2026-12-21', '2026-12-22', '2026-12-23']);
  assert.deepEqual(r.data.sesi.map(s => s.topik), ['Hiragana', 'Kosakata Hari 1', 'Tata Dasar Sederhana']);
  assert.ok(r.data.sesi[1].bentrok.includes('Rapat Tim'), JSON.stringify(r.data.sesi[1]));
  assert.ok(r.teks.includes('2026-12-22: Kosakata Hari 1'), r.teks);
  assert.equal(state.acaraKalender.length, 1, 'pratinjau tidak boleh menulis agenda');
  assert.ok(!state.notes.some(n => n.title.startsWith('Kurikulum:')), 'pratinjau tidak boleh membuat checklist');
});

/* U2 — Penolakan sumber. */
await uji('2. Sumber hilang/terkunci/ambigu/kosong & tanggal rusak ditolak', async () => {
  const hilang = await jalankanTool('kurikulum_rencana', { sumberJudul: 'Tidak Ada Catatan Ini' });
  assert.equal(hilang.ok, false);
  assert.ok(hilang.teks.includes('tidak ditemukan di vault yang terlihat'), hilang.teks);

  const terkunci = makeNote({ title: 'Rahasia Kurikulum', blocks: [makeBlock({ type: 'heading', content: 'Topik Rahasia' })] });
  terkunci.locked = true;
  state.notes.push(terkunci);
  const rKunci = await jalankanTool('kurikulum_rencana', { sumberJudul: 'Rahasia Kurikulum', mulaiIso: '2026-12-21' });
  assert.equal(rKunci.ok, false, 'sumber terkunci tidak boleh dipakai');
  assert.ok(!rKunci.teks.includes('Topik Rahasia'));

  state.notes.push(makeNote({ title: 'Kembar', blocks: [makeBlock({ type: 'heading', content: 'Satu' })] }));
  state.notes.push(makeNote({ title: 'Kembar', blocks: [makeBlock({ type: 'heading', content: 'Dua' })] }));
  const ambigu = await jalankanTool('kurikulum_rencana', { sumberJudul: 'Kembar', mulaiIso: '2026-12-21' });
  assert.equal(ambigu.ok, false);
  assert.ok(ambigu.teks.includes('ambigu'), ambigu.teks);

  state.notes.push(makeNote({ title: 'Kosong Sekali', blocks: [] }));
  const kosong = await jalankanTool('kurikulum_rencana', { sumberJudul: 'Kosong Sekali', mulaiIso: '2026-12-21' });
  assert.equal(kosong.ok, false);
  assert.ok(kosong.teks.includes('tidak punya heading'), kosong.teks);

  const tanggalRusak = await jalankanTool('kurikulum_rencana', { sumberJudul: 'Belajar Bahasa Jepang Dasar', mulaiIso: '2026-13-40' });
  assert.equal(tanggalRusak.ok, false);
  assert.ok(tanggalRusak.teks.includes('Tanggal mulai tidak valid'), tanggalRusak.teks);
});

/* U3 — Sidik salah & gerbang konfirmasi. */
await uji('3. Sidik salah menolak penerapan; tanpa konfirmasi tidak menulis', async () => {
  const gerbang = await jalankanTool('kurikulum_terapkan', { sumberJudul: 'Belajar Bahasa Jepang Dasar', mulaiIso: '2026-12-21', sidik: sidikSah });
  assert.equal(gerbang.butuhKonfirmasi, true, gerbang.teks);
  assert.equal(state.acaraKalender.length, 1);

  const salah = await jalankanTool('kurikulum_terapkan', { sumberJudul: 'Belajar Bahasa Jepang Dasar', mulaiIso: '2026-12-21', sidik: 'salah-total' }, { sudahKonfirmasi: true });
  assert.equal(salah.ok, false);
  assert.ok(salah.teks.includes('sudah berubah'), salah.teks);
  assert.equal(state.acaraKalender.length, 1, 'sidik salah tidak boleh menulis agenda');
  assert.ok(!state.notes.some(n => n.title.startsWith('Kurikulum:')), 'sidik salah tidak boleh membuat checklist');
});

/* U4 — Penerapan sah. */
await uji('4. Penerapan: agenda + checklist bersumber + Top 3, bentrok dilaporkan', async () => {
  const terapkan = await jalankanTool('kurikulum_terapkan', { sumberJudul: 'Belajar Bahasa Jepang Dasar', mulaiIso: '2026-12-21', sidik: sidikSah }, { sudahKonfirmasi: true });
  assert.equal(terapkan.ok, true, terapkan.teks);
  assert.equal(terapkan.data.idAgenda.length, 3);
  idChecklist = terapkan.data.checklistId;
  assert.ok(state.acaraKalender.some(a => a.judul === 'Belajar: Hiragana'));
  assert.ok(state.acaraKalender.some(a => a.judul === 'Belajar: Kosakata Hari 1'));
  assert.ok(terapkan.teks.includes('1 sesi bentrok'), terapkan.teks);

  const checklist = state.notes.find(n => n.id === idChecklist);
  assert.ok(checklist, 'checklist harus ada');
  assert.equal(checklist.title, 'Kurikulum: Belajar Bahasa Jepang Dasar');
  assert.equal(checklist.blocks.filter(b => b.type === 'todo').length, 3);
  assert.ok(checklist.blocks[0].content.includes('[2026-12-21]'), checklist.blocks[0].content);
  assert.ok(checklist.blocks[0].content.includes('sumber: Belajar Bahasa Jepang Dasar'), 'tiap sesi menelusur ke sumber');

  const top3 = JSON.parse(localStorage.getItem('hara.beranda.top3.v1') || '{"hari":{}}');
  const semuaItem = Object.values(top3.hari || {}).flatMap(h => h.item || []);
  assert.ok(semuaItem.some(i => i.teks === 'Belajar: Hiragana'), JSON.stringify(top3));
});

/* U5 — Sidik basi setelah sumber berubah. */
await uji('5. Sumber berubah setelah pratinjau → sidik basi menolak', async () => {
  const jumlahAgenda = state.acaraKalender.length;
  sumber.blocks.push(makeBlock({ type: 'heading', content: 'Topik Baru Terselip' }));
  const basi = await jalankanTool('kurikulum_terapkan', { sumberJudul: 'Belajar Bahasa Jepang Dasar', mulaiIso: '2026-12-21', sidik: sidikSah }, { sudahKonfirmasi: true });
  assert.equal(basi.ok, false);
  assert.ok(basi.teks.includes('sudah berubah'), basi.teks);
  assert.equal(state.acaraKalender.length, jumlahAgenda, 'penolakan basi tidak boleh menulis agenda baru');
});

/* U6 — Undo. */
await uji('6. Undo membalikkan agenda, checklist, dan Top 3', async () => {
  const undo = await batalkanAksiAgenTerakhir();
  assert.equal(undo.ok, true, JSON.stringify(undo));
  assert.ok(!state.acaraKalender.some(a => String(a.judul || '').startsWith('Belajar:')), 'agenda belajar terhapus oleh undo');
  assert.ok(state.acaraKalender.some(a => a.judul === 'Rapat Tim'), 'agenda lama pengguna tidak ikut terhapus');
  const checklist = state.notes.find(n => n.id === idChecklist);
  assert.ok(!checklist || !catatanTerlihat(checklist), 'checklist kurikulum tidak lagi terlihat setelah undo');
  const top3 = JSON.parse(localStorage.getItem('hara.beranda.top3.v1') || '{"hari":{}}');
  const semuaItem = Object.values(top3.hari || {}).flatMap(h => h.item || []);
  assert.ok(!semuaItem.some(i => i.teks === 'Belajar: Hiragana'), 'slot Top 3 kurikulum dikosongkan undo');
});

/* U7 — Konteks + offline. */
await uji('7. Konteks kurikulum terpilih; nol fetch', async () => {
  assert.ok(pilihKategoriToolRelevan('susunkurikulum dari catatan belajar', '').has('kalender'));
  assert.ok(pilihKategoriToolRelevan('susun kurikulum dari catatan belajar', '').has('kalender'));
  assert.equal(panggilanFetch, 0);
});

console.log(`\n=== SELESAI: ${lulus}/7 UJI 24.1 LULUS ===`);
