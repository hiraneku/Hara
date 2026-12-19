/* Uji otomatis AI Hara v2 — Fase C: Dynamic Tool Router, Hara Self-Knowledge Map,
   Deep Active Screen Context, & Multi-Step Batch Undo. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'http://localhost/',
});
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
const EFEK_MOD = await import(`../../docs/musik/efek.js?v=${V}`);
const { kumpulkanLivingContext } = await import(`../../docs/asisten/rag-lokal.js?v=${V}`);
const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js?v=${V}`);
const { karakterAktif } = await import(`../../docs/asisten/karakter.js?v=${V}`);
const {
  daftarToolsOpenAi, jalankanTool, adalahToolObservasi,
  mulaiBatchUndoAgen, selesaiBatchUndoAgen, batalkanAksiAgenTerakhir,
} = await import(`../../docs/asisten/tools.js?v=${V}`);

/* 1. Uji Hara Self-Knowledge Map (hara_bantuan_fitur) */
assert.ok(adalahToolObservasi('hara_bantuan_fitur'), 'hara_bantuan_fitur harus bertipe observasi');
const rPetaMusik = await jalankanTool('hara_bantuan_fitur', { topik: 'musik' });
assert.equal(rPetaMusik.ok, true);
assert.match(rPetaMusik.teks, /Convolution Reverb/);
assert.match(rPetaMusik.teks, /Slowed\+Reverb/);

const rPetaSemua = await jalankanTool('hara_bantuan_fitur', { topik: 'semua' });
assert.equal(rPetaSemua.ok, true);
assert.match(rPetaSemua.teks, /27 jenis blok/);
assert.match(rPetaSemua.teks, /Catatan terkunci/);

/* 2. Uji Dynamic Tool Router (hemat token vs kompatibilitas mundur penuh) */
const semuaOpenAi = daftarToolsOpenAi({ izinkanWeb: false });
assert.ok(semuaOpenAi.length >= 52, 'Tanpa pesan, daftarToolsOpenAi harus mengembalikan semua tool non-web');

const routerMusik = daftarToolsOpenAi({
  izinkanWeb: false,
  pesan: 'Aktifkan mode slowed + reverb dan naikkan bass di EQ',
  layarAktif: 'musik',
});
assert.ok(routerMusik.length < semuaOpenAi.length, 'Dynamic Tool Router harus memangkas jumlah tool secara signifikan');
const namaMusik = new Set(routerMusik.map(x => x.function.name));
assert.ok(namaMusik.has('musik_atur_efek'), 'Router musik wajib menyertakan musik_atur_efek');
assert.ok(namaMusik.has('musik_atur_eq_band'), 'Router musik wajib menyertakan musik_atur_eq_band');
assert.ok(namaMusik.has('hara_bantuan_fitur'), 'Router wajib menyertakan tool inti hara_bantuan_fitur');

const routerCatatan = daftarToolsOpenAi({
  izinkanWeb: false,
  pesan: 'Rapikan daftar to-do pada catatan risetku tanpa menghapus gambar',
  layarAktif: 'notes',
});
const namaCat = new Set(routerCatatan.map(x => x.function.name));
assert.ok(namaCat.has('catatan_baca_struktur'), 'Router catatan wajib menyertakan catatan_baca_struktur');
assert.ok(namaCat.has('catatan_edit_blok'), 'Router catatan wajib menyertakan catatan_edit_blok');

/* 3. Uji Deep Active Screen Context + Privasi Catatan Terkunci */
const nAktif = makeNote({
  title: 'Proposal Desain',
  blocks: [
    makeBlock({ type: 'heading', content: 'Tujuan', meta: { level: 1 } }),
    makeBlock({ type: 'image', content: '', meta: { src: 'data:image/png;base64,BBB', alt: 'Mockup' } }),
    makeBlock({ type: 'todo', content: 'Finalisasi', meta: { checked: false } }),
  ],
});
state.notes = [nAktif];
state.activeNoteId = nAktif.id;
state.screen = 'notes';
EFEK_MOD.ubahEfek('reverb', { aktif: true, p: { wet: 40 } });

const lc = kumpulkanLivingContext(new Date(2026, 11, 15, 10, 0), { izinKonteksHidup: true });
assert.equal(lc.layarAktif, 'notes');
assert.equal(lc.catatanTerbuka.totalBlok, 3);
assert.equal(lc.catatanTerbuka.jumlahMediaTerlindungi, 1);
assert.equal(lc.catatanTerbuka.todoTerbuka, 1);
assert.ok(lc.audioEfekAktif.includes('reverb'));

const ktx = rakitKonteksOptimal({
  karakter: karakterAktif(),
  riwayatPesan: [],
  pesanTerbaru: 'Tolong rapikan catatanku',
  livingContext: lc,
  batasToken: 8192,
  modePrompt: 'penuh',
});
assert.match(ktx.pesan[0].content, /Layar aktif saat ini: notes/);
assert.match(ktx.pesan[0].content, /1 blok media\/kaya DILINDUNGI/);

/* Privasi: bila catatan aktif dikunci, catatanTerbuka wajib null */
nAktif.locked = true;
const lcKunci = kumpulkanLivingContext(new Date(2026, 11, 15, 10, 0), { izinKonteksHidup: true });
assert.equal(lcKunci.catatanTerbuka, null, 'Catatan terkunci tidak boleh pernah masuk Deep Screen Context');
nAktif.locked = false;

/* 4. Uji Multi-Step Batch Undo: 2 mutasi dalam 1 giliran dipulihkan 1 ketuk */
EFEK_MOD.terapkanPresetEfek('mati');
const jmlCatatanAwal = state.notes.length;
mulaiBatchUndoAgen();
await jalankanTool('catatan_buat', { judul: 'Catatan Batch Undo', isi: 'Isi uji batch' });
await jalankanTool('musik_atur_efek', { resep: 'nightcore' });
selesaiBatchUndoAgen();

assert.equal(state.notes.length, jmlCatatanAwal + 1);
assert.equal(EFEK_MOD.ambilEfek().lebar.aktif, true);

const undoBatch = await batalkanAksiAgenTerakhir();
assert.equal(undoBatch.ok, true);
assert.equal(state.notes.length, jmlCatatanAwal, 'Batch Undo wajib memulihkan catatan_buat');
assert.equal(EFEK_MOD.ambilEfek().lebar.aktif, false, 'Batch Undo wajib memulihkan musik_atur_efek sekaligus');

console.log('✓ Semua uji AI Hara v2 Fase C (Dynamic Tool Router + Self-Knowledge + Deep Context + Batch Undo) LULUS');
process.exit(0);
