/* Uji Tahap 22.3 — Riwayat perubahan per catatan dari chat:
   1. Mutasi nyata (buat/tambah isi/edit/hapus via tools, edit presisi)
      terekam sebagai digest baris −/+ di RAM per catatan (riwayat-catatan.js).
   2. Chat: "apa yang berubah di catatan X?" / "riwayat catatan X" menampilkan
      digest terbaru-dulu; anaphora polos memakai konteks kerja 21.3.
   3. Kejujuran: judul tak ditemukan, judul ganda, catatan terkunci, dan
      catatan tanpa riwayat sesi ini semuanya dijawab tanpa tebakan/bocoran. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.indexedDB = fakeIDB;
dom.window.indexedDB = fakeIDB;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData', 'Image', 'NodeFilter']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { buatSesiBaru, pilihSesi, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const { resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const { state, simpanTahan } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { esc } = await import(`../../docs/core/dom.js${q}`);
const { rencanaEdit, terapkanEdit } = await import(`../../docs/asisten/edit-presisi.js${q}`);
const { catatUndoAgen, resetStackUndoRedoUntukUji } = await import(`../../docs/asisten/tools.js${q}`);
const {
  catatRiwayatCatatan, riwayatCatatan, buatBarisBeda, resetRiwayatCatatanUntukUji,
} = await import(`../../docs/asisten/riwayat-catatan.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 22.3: RIWAYAT PERUBAHAN PER CATATAN ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

async function siapkan() {
  localStorage.clear();
  resetCacheMemori();
  resetCacheAsisten();
  resetStackUndoRedoUntukUji();
  resetRiwayatCatatanUntukUji();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  kosongkanKonteksKerja();
  state.notes.length = 0;
  const sesi = buatSesiBaru('Sesi uji 22.3');
  pilihSesi(sesi.id);
  return sesi;
}

const para = (isi) => makeBlock({ type: 'paragraph', content: esc(isi) });
async function tanamCatatan(judul, isiBlok) {
  const n = makeNote({ title: judul, blocks: isiBlok.map(para) });
  state.notes.unshift(n);
  await simpanTahan();
  return n;
}
async function terapkanEditUji(pesan) {
  const rencana = rencanaEdit(pesan, [], null);
  assert.ok(rencana?.konfirmasi?.args?.token, `pratinjau harus terbentuk: ${JSON.stringify(rencana)?.slice(0, 240)}`);
  const res = await terapkanEdit(rencana.konfirmasi.args.token, catatUndoAgen);
  assert.equal(res.ok, true, `edit harus teraplikasi: ${res.teks}`);
  return res;
}

/* H0 — Unit digest & plafon perekam. */
await uji('0. buatBarisBeda menghasilkan baris −/+; no-op tak terekam; plafon 10', async () => {
  await siapkan();
  const sebelum = [para('Susu'), para('Roti')];
  const sesudah = [para('Kopi'), para('Roti')];
  const baris = buatBarisBeda(sebelum, sesudah);
  assert.ok(baris.some(b => b.startsWith('- ') && b.includes('Susu')), `ada baris lama: ${JSON.stringify(baris)}`);
  assert.ok(baris.some(b => b.startsWith('+ ') && b.includes('Kopi')), 'ada baris baru');
  assert.deepEqual(buatBarisBeda(sebelum, sebelum), [], 'identik → tanpa beda');

  assert.equal(catatRiwayatCatatan({ noteId: 'n1', judul: 'X', label: 'L' }, sebelum, sebelum), null, 'no-op tidak terekam');
  for (let i = 0; i < 12; i++) {
    catatRiwayatCatatan({ noteId: 'n1', judul: 'X', label: `ubah ${i}` }, [para(`versi ${i}`)], [para(`versi ${i + 1}`)]);
  }
  assert.equal(riwayatCatatan('n1', 20).length, 10, 'plafon per catatan 10');
  assert.ok(riwayatCatatan('n1')[0].label === 'ubah 11', 'terbaru lebih dulu');
});

/* H1 — Edit presisi terekam; chat menampilkan digestnya. */
await uji('1. Edit presisi tampil di "apa yang berubah di catatan Belanja?"', async () => {
  await siapkan();
  await tanamCatatan('Belanja', ['Susu', 'Roti']);
  await terapkanEditUji('di catatan "Belanja", ubah "Susu" menjadi "Kopi"');
  const res = await prosesPesanHybrid('apa yang berubah di catatan Belanja?');
  assert.ok(res.teks.includes('Riwayat perubahan "Belanja"'), `kepala riwayat: ${res.teks}`);
  assert.ok(res.teks.includes('Kopi') && res.teks.includes('Susu'), 'digest memuat lama dan baru');
  assert.ok(res.teks.includes('Edit catatan'), 'label aksi tampil');
});

/* H2 — Buat catatan via chat terekam sebagai penambahan. */
await uji('2. Pembuatan catatan via chat terekam di riwayatnya', async () => {
  await siapkan();
  await prosesPesanHybrid('Buat catatan BaruX: isi pertama sekali');
  const res = await prosesPesanHybrid('riwayat catatan BaruX');
  assert.ok(res.teks.includes('Buat catatan'), `label buat: ${res.teks}`);
  assert.ok(res.teks.includes('isi pertama'), 'isi awal tampil sebagai tambahan');
});

/* H3 — Catatan tanpa riwayat sesi ini: jujur. */
await uji('3. Catatan tanpa riwayat terekam dijawab jujur', async () => {
  await siapkan();
  await tanamCatatan('Polos', ['Isi polos']);
  const res = await prosesPesanHybrid('riwayat catatan Polos');
  assert.ok(res.teks.includes('Belum ada riwayat perubahan tercatat'), `jujur: ${res.teks}`);
});

/* H4 — Judul tak dikenal: tidak ditemukan, tanpa tebakan. */
await uji('4. Judul tidak dikenal dijawab tidak ditemukan', async () => {
  await siapkan();
  const res = await prosesPesanHybrid('riwayat catatan JudulTidakAdaZZ');
  assert.ok(res.teks.includes('tidak ditemukan di vault yang terlihat'), `jujur: ${res.teks}`);
});

/* H5 — Anaphora polos memakai konteks kerja (catatan terakhir sesi). */
await uji('5. "apa yang berubah?" polos merujuk catatan terakhir sesi', async () => {
  await siapkan();
  await prosesPesanHybrid('Buat catatan Belanja: Susu; Roti');
  await terapkanEditUji('di catatan "Belanja", ubah "Susu" menjadi "Kopi"');
  const res = await prosesPesanHybrid('apa yang berubah?');
  assert.ok(res.teks.includes('Belanja'), `anaphora menemukan Belanja: ${res.teks}`);
  assert.ok(res.teks.includes('Kopi'), 'perubahan terakhir tampil');
});

/* H6 — Terkunci tidak bocor; judul ganda ditolak tanpa tebakan. */
await uji('6. Catatan terkunci & judul ganda tidak pernah dibocorkan/ditebak', async () => {
  await siapkan();
  const terkunci = await tanamCatatan('RahasiaKu', ['isi rahasia']);
  terkunci.locked = true;
  catatRiwayatCatatan({ noteId: terkunci.id, judul: 'RahasiaKu', label: 'Edit rahasia' }, [], [para('RAHASIAXXX')]);
  const resKunci = await prosesPesanHybrid('riwayat catatan RahasiaKu');
  assert.ok(resKunci.teks.includes('tidak ditemukan di vault yang terlihat'), `terkunci tampak tak ditemukan: ${resKunci.teks}`);
  assert.ok(!resKunci.teks.includes('RAHASIAXXX'), 'isi terkunci tidak bocor ke mana pun');

  await tanamCatatan('Ganda', ['satu']);
  await tanamCatatan('Ganda', ['dua']);
  const resGanda = await prosesPesanHybrid('riwayat catatan Ganda');
  assert.ok(resGanda.teks.includes('tidak berani menebak'), `ganda jujur ambigu: ${resGanda.teks}`);
});

/* H7 — Transit undo/redo juga terekam (digest tidak pernah basi). */
await uji('7. Urungkan & ulangi tercatat sebagai baris riwayat berikutnya', async () => {
  await siapkan();
  await tanamCatatan('Belanja', ['Susu', 'Roti']);
  await terapkanEditUji('di catatan "Belanja", ubah "Susu" menjadi "Kopi"');
  await prosesPesanHybrid('urungkan');
  let res = await prosesPesanHybrid('apa yang berubah di catatan Belanja?');
  assert.ok(res.teks.includes('Urungkan perubahan'), `undo terekam: ${res.teks}`);
  assert.ok(res.teks.includes('+ Susu') || res.teks.includes('Susu'), 'digest undo mengembalikan Susu');
  await prosesPesanHybrid('ulangi perubahan');
  res = await prosesPesanHybrid('apa yang berubah di catatan Belanja?');
  assert.ok(res.teks.includes('Terapkan ulang perubahan'), `redo terekam: ${res.teks}`);
  assert.ok(res.teks.includes('Kopi'), 'digest redo memasang Kopi lagi');
});

console.log(`\nSemua ${lulus} uji 22.3 (riwayat perubahan per catatan) LULUS 100%.`);
