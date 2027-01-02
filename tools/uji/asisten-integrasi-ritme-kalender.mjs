/* Uji 23.4 — Kontrak Integrasi Tahap 23 untuk Ritme, Kalender & Tugas:
   1. Ritme terbuka: ringkas jalan; catat check-in berhenti di gerbang
      konfirmasi lalu tersimpan; teks tak terurai ditolak.
   2. Ritme terkunci AES-GCM: ringkas & catat ditolak tanpa menulis;
      buka kunci memulihkan (cek kemampuan nyata, pola 23.3).
   3. Kalender: tambah agenda yang bentrok waktu dilaporkan jujur
      (peringatan bentrok), yang bebas tidak diperingatkan.
   4. Kueri kosong pada ubah/hapus agenda ditolak — tidak boleh mengenai
      agenda pertama secara diam-diam; hapus tetap lewat konfirmasi.
   5. Tugas: catatan terkunci tidak pernah tampil di jadwal maupun bisa
      ditandai selesai dari chat; tugas terlihat normal.
   6. Konteks memilih kategori yang benar; nol panggilan fetch (offline). */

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
globalThis.fetch = async () => { panggilanFetch += 1; throw new Error('jaringan dimatikan untuk uji 23.4'); };

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { state } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { jalankanTool, pilihKategoriToolRelevan } = await import(`../../docs/asisten/tools.js${q}`);
const {
  muatRitme, aktifkanKunciRitme, bukaKunciRitme, kunciUlangRitme, apakahRitmeTerkunci,
} = await import(`../../docs/ritme/simpan.js${q}`);

console.log('=== UJI 23.4: KONTRAK INTEGRASI RITME, KALENDER & TUGAS ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}
state.acaraKalender = [];
state.notes = [];

/* U1 — Ritme terbuka. */
await uji('1. Ritme terbuka: ringkas jalan; catat lewat konfirmasi lalu tersimpan', async () => {
  const ringkas = await jalankanTool('ritme_ringkas', {});
  assert.equal(ringkas.ok, true, ringkas.teks);

  const gerbang = await jalankanTool('ritme_catat', { teks: 'cerah 5 olahraga pagi' });
  assert.equal(gerbang.butuhKonfirmasi, true, 'catat check-in wajib konfirmasi dulu');

  const tulis = await jalankanTool('ritme_catat', { teks: 'cerah 5 olahraga pagi' }, { sudahKonfirmasi: true });
  assert.equal(tulis.ok, true, tulis.teks);
  const hariIni = new Date().toISOString().slice(0, 10);
  const data = muatRitme();
  assert.ok(JSON.stringify(data).includes('cerah'), 'check-in cerah harus tersimpan di Ritme');

  const kosong = await jalankanTool('ritme_catat', { teks: '   ' }, { sudahKonfirmasi: true });
  assert.equal(kosong.ok, false, 'teks kosong ditolak jujur');
});

/* U2 — Ritme terkunci. */
await uji('2. Ritme terkunci AES-GCM: ringkas & catat ditolak; buka kunci memulihkan', async () => {
  await aktifkanKunciRitme('RitmeUji23#Kunci');
  kunciUlangRitme();
  assert.equal(apakahRitmeTerkunci(), true);

  const ringkas = await jalankanTool('ritme_ringkas', {});
  assert.equal(ringkas.ok, false);
  assert.ok(ringkas.teks.includes('terkunci'), ringkas.teks);

  const catat = await jalankanTool('ritme_catat', { teks: 'sedih 2 lelah sekali' }, { sudahKonfirmasi: true });
  assert.equal(catat.ok, false);
  assert.ok(catat.teks.includes('terkunci'), catat.teks);

  await bukaKunciRitme('RitmeUji23#Kunci');
  assert.equal(apakahRitmeTerkunci(), false);
  const pulih = await jalankanTool('ritme_ringkas', {});
  assert.equal(pulih.ok, true, pulih.teks);
});

/* U3 — Bentrok kalender diperingatkan. */
await uji('3. Kalender: agenda bentrok diperingatkan jujur, yang bebas tidak', async () => {
  const a = await jalankanTool('kalender_tambah_agenda', { judul: 'Standup Tim', tanggalIso: '2026-12-20', jam: '10:00', durasiMenit: 60 });
  assert.equal(a.ok, true, a.teks);
  assert.ok(!a.teks.includes('bentrok'), `agenda pertama tidak bentrok: ${a.teks}`);

  const b = await jalankanTool('kalender_tambah_agenda', { judul: 'Review Panjang', tanggalIso: '2026-12-20', jam: '10:30', durasiMenit: 60 });
  assert.equal(b.ok, true, b.teks);
  assert.ok(b.teks.includes('bentrok') && b.teks.includes('Standup Tim'), `bentrok harus disebut dengan nama lawannya: ${b.teks}`);

  const c = await jalankanTool('kalender_tambah_agenda', { judul: 'Makan Siang', tanggalIso: '2026-12-20', jam: '13:00', durasiMenit: 60 });
  assert.equal(c.ok, true, c.teks);
  assert.ok(!c.teks.includes('bentrok'), `slot bebas tidak boleh diperingatkan: ${c.teks}`);
});

/* U4 — Kueri kosong ubah/hapus ditolak; hapus lewat konfirmasi. */
await uji('4. Kueri kosong ubah/hapus ditolak; hapus sah lewat gerbang konfirmasi', async () => {
  const jumlah = state.acaraKalender.length;
  const ubahKosong = await jalankanTool('kalender_ubah_agenda', { kueri: '  ', judulBaru: 'Judul Siluman' });
  assert.equal(ubahKosong.ok, false, 'kueri kosong tidak boleh mengubah agenda pertama');
  assert.ok(!state.acaraKalender.some(a => a.judul === 'Judul Siluman'));

  const hapusKosong = await jalankanTool('kalender_hapus_agenda', { kueri: '' }, { sudahKonfirmasi: true });
  assert.equal(hapusKosong.ok, false, 'kueri kosong tidak boleh menghapus agenda pertama');
  assert.equal(state.acaraKalender.length, jumlah);

  const minta = await jalankanTool('kalender_hapus_agenda', { kueri: 'Standup Tim' });
  assert.equal(minta.butuhKonfirmasi, true);
  assert.equal(state.acaraKalender.length, jumlah, 'belum terhapus sebelum konfirmasi');
  const hapus = await jalankanTool('kalender_hapus_agenda', { kueri: 'Standup Tim' }, { sudahKonfirmasi: true });
  assert.equal(hapus.ok, true, hapus.teks);
  assert.equal(state.acaraKalender.length, jumlah - 1);
});

/* U5 — Tugas: terkunci tak terlihat, terlihat normal. */
await uji('5. Tugas: catatan terkunci tak tampil & tak bisa diselesaikan dari chat', async () => {
  const rahasia = makeNote({ title: 'Brankas Tugas', blocks: [makeBlock({ type: 'todo', content: 'tugas rahasia terkunci' })] });
  rahasia.locked = true;
  const daftar = makeNote({ title: 'Daftar Tugas', blocks: [makeBlock({ type: 'todo', content: 'beli kopi tugas' })] });
  state.notes = [rahasia, daftar];

  const lihat = await jalankanTool('kalender_lihat_jadwal', { rentang: 'hari_ini' });
  assert.equal(lihat.ok, true, lihat.teks);
  assert.ok(lihat.teks.includes('beli kopi tugas'), 'tugas terlihat harus tampil');
  assert.ok(!lihat.teks.includes('rahasia terkunci'), 'tugas terkunci tidak boleh bocor ke jadwal');

  const selesaikanRahasia = await jalankanTool('tugas_selesai', { kueri: 'rahasia' });
  assert.equal(selesaikanRahasia.ok, false, 'tugas di catatan terkunci tidak boleh disentuh');

  const tambahKosong = await jalankanTool('tugas_tambah', { teks: ' ' });
  assert.equal(tambahKosong.ok, false);
  const tambah = await jalankanTool('tugas_tambah', { teks: 'antre formulir 23.4' });
  assert.equal(tambah.ok, true, tambah.teks);

  const selesai = await jalankanTool('tugas_selesai', { kueri: 'beli kopi' });
  assert.equal(selesai.ok, true, selesai.teks);
  assert.equal(daftar.blocks[0].meta?.checked, true);
});

/* U6 — Konteks + offline mutlak. */
await uji('6. Konteks kategori benar; nol fetch di semua jalur 23.4', async () => {
  assert.ok(pilihKategoriToolRelevan('jadwal saya hari ini', '').has('kalender'));
  assert.ok(pilihKategoriToolRelevan('mood saya bagaimana', 'ritme').has('beranda'));
  assert.ok(pilihKategoriToolRelevan('', 'calendar').has('kalender'));
  assert.equal(panggilanFetch, 0, 'jalur Ritme/Kalender/Tugas tidak boleh menyentuh jaringan');
});

console.log(`\n=== SELESAI: ${lulus}/6 UJI 23.4 LULUS ===`);
