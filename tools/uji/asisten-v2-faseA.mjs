/* Uji otomatis AI Hara v2 — Fase A: Block-Aware Note Architect.
   Memverifikasi:
   1. markdownKeBlokCatatan v2 (table, callout, toggle, math, chart, diagram).
   2. catatan_baca_struktur (peta blok bernomor + penandaan DILINDUNGI + paginasi).
   3. catatan_edit_blok (Media Guard anti-hapus image/table, sisip_setelah, rapikan_todo, pindah) + Snapshot Undo 1-ketuk.
   4. catatan_edit mode 'ganti' tetap melindungi blok media/kaya.
   5. catatan_tautkan_wikilink (menghormati catatan terkunci), catatan_triage_inbox, & catatan_pin_arsip + Undo. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'http://localhost/',
});
import { indexedDB } from 'fake-indexeddb';
globalThis.indexedDB = dom.window.indexedDB = indexedDB;
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
assert.ok(V, 'Versi V di docs/app.js harus terbaca');

const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js?v=${V}`);
const { markdownKeBlokCatatan } = await import(`../../docs/asisten/simpan-catatan.js?v=${V}`);
const {
  jalankanTool, daftarSkemaTools, adalahToolObservasi, batalkanAksiAgenTerakhir,
} = await import(`../../docs/asisten/tools.js?v=${V}`);

/* 1. Uji markdownKeBlokCatatan v2 untuk 6 blok kaya asli Hara */
const mdKaya = [
  '# Rencana Produk',
  '',
  '| Fitur | Status | Prioritas |',
  '| --- | --- | --- |',
  '| AI v2 | Jalan | Tinggi |',
  '| DSP Audio | Siap | Tinggi |',
  '',
  '> [!tip] Saran Arsitektur',
  '> Jaga blok media agar selalu terlindungi.',
  '',
  ':::toggle Detail Teknis',
  'Menggunakan Snapshot Undo otomatis.',
  ':::',
  '',
  '$$E = mc^2$$',
  '',
  '```chart',
  'tipe: bar',
  'judul: Progres Kuartal',
  'Q1: 45',
  'Q2: 80',
  '```',
  '',
  '```diagram',
  'A[Prompt] --> B[Router]',
  'B --> C[Tool]',
  '```',
].join('\n');

const blokKaya = markdownKeBlokCatatan(mdKaya);
const tipeBlok = blokKaya.map(b => b.type);
assert.ok(tipeBlok.includes('heading'), 'Harus menghasilkan heading');
assert.ok(tipeBlok.includes('table'), 'Harus menghasilkan blok table asli');
assert.ok(tipeBlok.includes('callout'), 'Harus menghasilkan blok callout asli');
assert.ok(tipeBlok.includes('toggle'), 'Harus menghasilkan blok toggle asli');
assert.ok(tipeBlok.includes('math'), 'Harus menghasilkan blok math asli');
assert.ok(tipeBlok.includes('chart'), 'Harus menghasilkan blok chart asli');
assert.ok(tipeBlok.includes('diagram'), 'Harus menghasilkan blok diagram asli');

const bTable = blokKaya.find(b => b.type === 'table');
assert.equal(bTable.meta.rows.length, 3, 'Tabel harus memiliki 1 header + 2 baris data');
assert.deepEqual(bTable.meta.rows[0], ['Fitur', 'Status', 'Prioritas']);

const bCallout = blokKaya.find(b => b.type === 'callout');
assert.equal(bCallout.meta.variant, 'tip');
assert.equal(bCallout.meta.label, 'Saran Arsitektur');

const bToggle = blokKaya.find(b => b.type === 'toggle');
assert.equal(bToggle.meta.summary, 'Detail Teknis');

const bMath = blokKaya.find(b => b.type === 'math');
assert.equal(bMath.meta.expr, 'E = mc^2');

const bChart = blokKaya.find(b => b.type === 'chart');
assert.equal(bChart.meta.tipe, 'bar');
assert.equal(bChart.meta.judul, 'Progres Kuartal');

/* 2. Uji catatan_baca_struktur + paginasi */
const nKompleks = makeNote({
  title: 'Dokumen Riset Kompleks',
  tags: ['riset', 'ai'],
  blocks: [
    makeBlock({ type: 'heading', content: 'Bab 1', meta: { level: 1 } }),
    makeBlock({ type: 'image', content: '', meta: { src: 'data:image/png;base64,AAA', alt: 'Diagram papan' } }),
    makeBlock({ type: 'todo', content: 'Review kode', meta: { checked: true } }),
    makeBlock({ type: 'todo', content: 'Tulis uji otomatis', meta: { checked: false } }),
    makeBlock({ type: 'todo', content: 'Tulis uji otomatis', meta: { checked: false } }),
    makeBlock({ type: 'table', content: '', meta: { rows: [['A', 'B'], ['1', '2']] } }),
  ],
});
state.notes = [nKompleks];
state.activeNoteId = nKompleks.id;

assert.ok(adalahToolObservasi('catatan_baca_struktur'), 'catatan_baca_struktur harus bertipe observasi');
assert.ok(daftarSkemaTools().length >= 49, 'Total tool harus >= 49 pasca Fase A');

const p1 = await jalankanTool('catatan_baca_struktur', { noteId: nKompleks.id, mulai: 0, batas: 3 });
assert.equal(p1.ok, true);
assert.equal(p1.data.totalBlok, 6);
assert.equal(p1.data.jumlahTerlindungi, 2, 'Harus mendeteksi 2 blok terlindungi (image & table)');
assert.equal(p1.data.masihAda, true, 'Paginasi batas=3 harus menandai masihAda=true');
assert.match(p1.teks, /#1 image · DILINDUNGI/);

/* 3. Uji Media Guard + sisip_setelah + rapikan_todo + Snapshot Undo */
const tolakanGuard = await jalankanTool('catatan_edit_blok', {
  noteId: nKompleks.id,
  aksi: 'hapus',
  indeks: 1, // blok image
});
assert.equal(tolakanGuard.ok, false, 'Media Guard wajib menolak hapus blok image tanpa paksa=true');
assert.match(tolakanGuard.teks, /Media Guard/);
assert.equal(nKompleks.blocks.length, 6, 'Blok image tidak boleh terhapus');

state.activeNoteId=nKompleks.id;
for (const id of ['catatan_baca_struktur','catatan_edit_blok']) {
  assert.equal((await jalankanTool(id,{noteId:'absen',aksi:'hapus',indeks:0})).ok,false);
}
const konfirmasi = r => jalankanTool(r.konfirmasi.tool,r.konfirmasi.args,{sudahKonfirmasi:true});
const hapus=await jalankanTool('catatan_edit_blok',{noteId:nKompleks.id,aksi:'hapus',indeks:0},{konfirmasiDestruktif:false});
assert.ok(hapus.butuhKonfirmasi);
assert.equal(nKompleks.blocks.length,6);
nKompleks.blocks.reverse();
assert.equal((await konfirmasi(hapus)).ok,false);
nKompleks.blocks.reverse();
assert.equal((await konfirmasi(hapus)).ok,false);
const sisipDraft = await jalankanTool('catatan_edit_blok', {
  noteId: nKompleks.id,
  aksi: 'sisip_setelah',
  indeks: 0,
  isiMarkdown: '> [!info] Ringkasan\n> Blok ini disisipkan tepat setelah Bab 1.',
});
const sisipRes=await konfirmasi(sisipDraft);
assert.equal(sisipRes.bukti?.jenis,'simpan',sisipRes.teks);
assert.equal(sisipRes.ok, true);
assert.equal(nKompleks.blocks[1].type, 'callout');
assert.equal(nKompleks.blocks[2].type, 'image', 'Gambar harus bergeser utuh ke posisi #2');

const undoSisip = await batalkanAksiAgenTerakhir();
assert.equal(undoSisip.ok, true);
assert.equal(nKompleks.blocks.length, 6, 'Undo 1-ketuk wajib mengembalikan jumlah blok asli');
assert.equal(nKompleks.blocks[1].type, 'image');

const rapiDraft = await jalankanTool('catatan_edit_blok', {
  noteId: nKompleks.id,
  aksi: 'rapikan_todo',
});
const rapiRes=await konfirmasi(rapiDraft);
assert.equal(rapiRes.ok, true);
const todosSetelah = nKompleks.blocks.filter(b => b.type === 'todo');
assert.equal(todosSetelah.length, 2, '1 todo duplikat harus dihapus');
assert.equal(todosSetelah[0].meta.checked, false, 'Todo belum selesai harus di atas');
assert.equal(todosSetelah[1].meta.checked, true, 'Todo selesai harus di bawah');
assert.ok(nKompleks.blocks.some(b => b.type === 'image'), 'Blok image wajib tetap utuh');
assert.ok(nKompleks.blocks.some(b => b.type === 'table'), 'Blok table wajib tetap utuh');

/* 4. Uji catatan_edit mode 'ganti' tetap melindungi blok media/kaya */
const gantiRes = await jalankanTool('catatan_edit', {
  noteId: nKompleks.id,
  mode: 'ganti',
  isiMarkdown: '## Ringkasan Baru\nTeks utama telah ditulis ulang dengan rapi.',
});
assert.equal(gantiRes.ok, true);
assert.ok(nKompleks.blocks.some(b => b.type === 'image'), 'Mode ganti tanpa timpaMedia wajib mempertahankan image');
assert.ok(nKompleks.blocks.some(b => b.type === 'table'), 'Mode ganti tanpa timpaMedia wajib mempertahankan table');

const undoGanti = await batalkanAksiAgenTerakhir();
assert.equal(undoGanti.ok, true, 'Undo catatan_edit wajib berfungsi');

/* 5. Uji Wikilink Graf Cerdas (hormati catatan terkunci), Triage Inbox, & Pin/Arsip */
const nTerkait = makeNote({
  title: 'Arsitektur Riset AI Hara',
  tags: ['riset', 'ai'],
  blocks: [makeBlock({ type: 'paragraph', content: 'Catatan terkait riset AI.' })],
});
const nRahasia = makeNote({
  title: 'Rahasia Riset AI Pribadi',
  tags: ['riset', 'ai'],
  blocks: [makeBlock({ type: 'paragraph', content: 'Data terkunci.' })],
});
nRahasia.locked = true;
const nInbox = makeNote({
  title: 'Ide Cepat dari Inbox',
  blocks: [makeBlock({ type: 'paragraph', content: 'Catat cepat' })],
});
nInbox.inbox = true;
state.notes.push(nTerkait, nRahasia, nInbox);

const linkRes = await jalankanTool('catatan_tautkan_wikilink', { noteId: nKompleks.id });
assert.equal(linkRes.ok, true);
assert.match(linkRes.teks, /\[\[Arsitektur Riset AI Hara\]\]/);
assert.doesNotMatch(linkRes.teks, /Rahasia Riset AI Pribadi/, 'Catatan terkunci tidak boleh pernah ditautkan');

const inboxRes = await jalankanTool('catatan_triage_inbox', { aksi: 'rapikan', tagDefault: 'terproses' });
assert.equal(inboxRes.ok, true);
assert.equal(nInbox.inbox, false, 'Catatan Inbox harus keluar dari Inbox');
assert.ok(nInbox.tags.includes('terproses'));

const undoInbox = await batalkanAksiAgenTerakhir();
assert.equal(undoInbox.ok, true);
assert.equal(nInbox.inbox, true, 'Undo Triage Inbox wajib mengembalikan status inbox');

const pinRes = await jalankanTool('catatan_pin_arsip', { noteId: nKompleks.id, aksi: 'pin' });
assert.equal(pinRes.ok, true);
assert.equal(nKompleks.pinned, true);
await batalkanAksiAgenTerakhir();
assert.equal(nKompleks.pinned, false);

console.log('✓ Semua uji AI Hara v2 Fase A (Block-Aware Note Architect + Media Guard + Graf Cerdas) LULUS');
process.exit(0);
