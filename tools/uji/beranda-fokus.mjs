/* Uji Beranda Paket 5.2 — Widget "Top 3 Fokus Hari Ini" (Daily Focus Pin):
   1. Slot widget 'fokus' terdaftar lengkap di URUTAN_WIDGET_BAWAAN & DAFTAR_WIDGET_BERANDA (default aktif).
   2. CRUD 3 slot prioritas (#1..#3), progress bar, & status tuntas penuh + render HTML DOM.
   3. Smart Carry-Over lintas hari: deteksi fokus kemarin belum selesai, terapkan, & abaikan.
   4. Tarik 1-ketuk dari Tugas Catatan + privasi ketat (catatan terkunci/sampah tidak bocor) + sinkron centang 2-arah.
   5. Ritme 7 hari terakhir & perhitungan streak hari tuntas beruntun.
   6. Anti-XSS total & paritas 100% kamus i18n EN & JA untuk docs/home/beranda-fokus.js. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="bh-fokus-wadah"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;

const verMatch = fs.readFileSync('docs/home/beranda-fokus.js', 'utf8').match(/\?v=\d+/);
const vq = verMatch ? verMatch[0] : '';

const {
  URUTAN_WIDGET_BAWAAN, DAFTAR_WIDGET_BERANDA, ambilTemaBeranda,
} = await import(`../../docs/home/beranda-tema.js${vq}`);
const {
  isoHariFokus, ambilSlotFokus, ringkasProgresFokus, simpanSlotFokus,
  toggleSlotFokus, hapusSlotFokus, cariCarryOverFokus, terapkanCarryOverFokus,
  abaikanCarryOverFokus, ambilSaranTugasFokus, sematTugasKeFokus,
  ambilRitmeFokus7Hari, fokusWidgetHtml,
} = await import(`../../docs/home/beranda-fokus.js${vq}`);
const { state } = await import(`../../docs/core/store.js${vq}`);
const { EN } = await import(`../../docs/core/bahasa-en.js${vq}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js${vq}`);

let lolos = 0;
let gagal = 0;
function uji(nama, fn) {
  try {
    fn();
    console.log(`  ✓ ${nama}`);
    lolos++;
  } catch (err) {
    console.error(`  ✗ ${nama}\n   `, err.message);
    gagal++;
  }
}

console.log('=== Uji Beranda Paket 5.2: Widget "Top 3 Fokus Hari Ini" ===');

uji('1. Slot widget "fokus" terdaftar di beranda-tema.js & aktif default', () => {
  assert.ok(URUTAN_WIDGET_BAWAAN.includes('fokus'), 'fokus ada di URUTAN_WIDGET_BAWAAN');
  assert.ok(DAFTAR_WIDGET_BERANDA.some(w => w.id === 'fokus' && w.bawaan === true), 'fokus terdaftar sebagai widget bawaan');
  const tema = ambilTemaBeranda();
  assert.equal(tema.widget.tampil.fokus, true, 'tampil.fokus aktif default');
});

uji('2. CRUD 3 slot prioritas, progress bar, & status tuntas penuh', () => {
  localStorage.clear();
  const hari = '2026-12-11';
  simpanSlotFokus(0, 'Rilis Paket 5.2 Beranda', {}, hari);
  simpanSlotFokus(1, 'Tinjau desain Sprite Karakter', {}, hari);
  simpanSlotFokus(2, 'Olahraga 20 menit', {}, hari);

  let slot = ambilSlotFokus(hari, { sinkronCatatan: false });
  assert.equal(slot.filter(Boolean).length, 3, '3 slot terisi');
  assert.equal(ringkasProgresFokus(slot).persen, 0);

  toggleSlotFokus(0, hari, { simpanCatatan: false });
  toggleSlotFokus(1, hari, { simpanCatatan: false });
  let prog = ringkasProgresFokus(ambilSlotFokus(hari, { sinkronCatatan: false }));
  assert.equal(prog.selesai, 2);
  assert.equal(prog.persen, 67);
  assert.equal(prog.tuntasSemua, false);

  toggleSlotFokus(2, hari, { simpanCatatan: false });
  prog = ringkasProgresFokus(ambilSlotFokus(hari, { sinkronCatatan: false }));
  assert.equal(prog.tuntasSemua, true, '3/3 selesai menandai tuntasSemua');

  const html = fokusWidgetHtml(ambilTemaBeranda(), new Date(2026, 11, 11, 10, 0));
  assert.ok(html.includes('id="bh-fokus-card"'), 'kartu fokus dirender');
  assert.ok(html.includes('is-all-done'), 'kelas is-all-done hadir saat 3/3 tuntas');
  assert.ok(html.includes('3/3'), 'counter 3/3 ditampilkan');

  assert.equal(hapusSlotFokus(1, hari), true, 'hapus slot 1 berhasil');
  assert.equal(ambilSlotFokus(hari, { sinkronCatatan: false })[1], null);
});

uji('3. Smart Carry-Over lintas hari: deteksi, terapkan (tag bawaan), & abaikan', () => {
  localStorage.clear();
  const kemarin = '2026-12-10';
  const hariIni = '2026-12-11';
  simpanSlotFokus(0, 'Selesai kemarin', { selesai: true }, kemarin);
  simpanSlotFokus(1, 'Lanjut riset shader', { selesai: false }, kemarin);
  simpanSlotFokus(2, 'Kirim laporan', { selesai: false }, kemarin);

  const carry = cariCarryOverFokus(hariIni);
  assert.ok(carry && carry.kemarin === true, 'carry-over kemarin terdeteksi');
  assert.equal(carry.daftar.length, 2, 'hanya 2 fokus belum selesai yang ditawarkan');

  const masuk = terapkanCarryOverFokus(hariIni);
  assert.equal(masuk, 2, '2 fokus dibawa ke hari ini');
  const slot = ambilSlotFokus(hariIni, { sinkronCatatan: false });
  assert.equal(slot[0]?.teks, 'Lanjut riset shader');
  assert.equal(slot[0]?.bawaan, true, 'item carry-over diberi flag bawaan');
  assert.equal(slot[1]?.teks, 'Kirim laporan');
  assert.equal(cariCarryOverFokus(hariIni), null, 'banner carry-over hilang setelah diterapkan');

  // Uji abaikan carry-over pada hari lain
  const besok = '2026-12-12';
  assert.ok(cariCarryOverFokus(besok), 'besok mendeteksi 2 item belum tuntas');
  abaikanCarryOverFokus(besok);
  assert.equal(cariCarryOverFokus(besok), null, 'setelah diabaikan, carry-over tidak muncul lagi');
});

uji('4. Tarik dari Tugas Catatan + privasi ketat + sinkron centang 2-arah', () => {
  localStorage.clear();
  const hari = '2026-12-11';
  const sekarang = new Date(2026, 11, 11, 9, 0);
  const catatanMock = [
    {
      id: 'n-terkunci',
      title: 'Rahasia',
      locked: true,
      blocks: [{ id: 'b-lock', type: 'todo', content: 'PIN Bank Rahasia', meta: { checked: false } }],
    },
    {
      id: 'n-sampah',
      title: 'Sampah',
      deletedAt: Date.now(),
      blocks: [{ id: 'b-del', type: 'todo', content: 'Jangan tampil', meta: { checked: false } }],
    },
    {
      id: 'n-aktif',
      title: 'Proyek Hara',
      pinned: true,
      updated: Date.now(),
      blocks: [
        { id: 'b-1', type: 'todo', content: 'Perbaiki ikon Beranda', meta: { checked: false } },
        { id: 'b-2', type: 'todo', content: 'Sudah selesai', meta: { checked: true } },
      ],
    },
  ];
  state.notes = catatanMock;
  const cekTerlihat = n => !n.locked;

  const saran = ambilSaranTugasFokus(catatanMock, sekarang, cekTerlihat, hari);
  assert.equal(saran.length, 1, 'hanya 1 tugas aktif terlihat yang muncul');
  assert.equal(saran[0].teks, 'Perbaiki ikon Beranda');
  assert.ok(!saran.some(x => x.teks.includes('PIN Bank')), 'catatan terkunci tidak bocor');
  assert.ok(!saran.some(x => x.teks.includes('Jangan tampil')), 'catatan sampah tidak bocor');

  const idx = sematTugasKeFokus(saran[0], hari);
  assert.equal(idx, 0, 'tugas tersemat di slot 0');
  assert.equal(sematTugasKeFokus(saran[0],hari),-1);

  // Toggle dari Beranda -> harus menyinkronkan block.meta.checked di Catatan
  const res = toggleSlotFokus(0, hari, { notes: catatanMock, cekTerlihat, simpanCatatan: false });
  assert.equal(res.catatanIkutBerubah, true, 'sinkron 2-arah aktif');
  assert.equal(catatanMock[2].blocks[0].meta.checked, true, 'blok todo di Catatan ikut tercentang');

  // Ubah di Catatan -> ambilSlotFokus harus menyinkronkan balik ke Beranda
  catatanMock[2].blocks[0].meta.checked = false;
  assert.ok(catatanMock[2].blocks[0].meta.done);
  catatanMock[2].blocks[0].content = 'Revisi desain';
  const slotSegar = ambilSlotFokus(hari, { notes: catatanMock, cekTerlihat });
  assert.equal(slotSegar[0].teks,'Revisi desain');
  catatanMock[2].trashed = true;
  assert.equal(toggleSlotFokus(0,hari,{notes:catatanMock,cekTerlihat}),null);
  assert.equal(ambilSlotFokus(hari,{notes:catatanMock,cekTerlihat})[0],null);
  assert.equal(slotSegar[0].selesai, false, 'perubahan dari Catatan tersinkron balik ke Beranda');
});

uji('5. Ritme 7 hari terakhir & perhitungan streak hari tuntas beruntun', () => {
  localStorage.clear();
  simpanSlotFokus(0, 'A', { selesai: true }, '2026-12-09');
  simpanSlotFokus(0, 'B', { selesai: true }, '2026-12-10');
  simpanSlotFokus(0, 'C', { selesai: true }, '2026-12-11');

  const { titik, streak } = ambilRitmeFokus7Hari('2026-12-11');
  assert.equal(titik.length, 7, 'tepat 7 titik ritme');
  assert.equal(titik[6].hariIni, true);
  assert.equal(titik[6].status, 'penuh');
  assert.equal(streak, 3, 'streak 3 hari beruntun dihitung tepat');
  assert.equal(isoHariFokus(new Date(2026, 11, 11)), '2026-12-11');
});

uji('6. Anti-XSS total & paritas 100% kamus i18n EN & JA untuk docs/home/beranda-fokus.js', () => {
  localStorage.clear();
  const hari = '2026-12-11';
  simpanSlotFokus(0, '<img src=x onerror=alert(1)> Fokus Aman', {}, hari);
  const html = fokusWidgetHtml(ambilTemaBeranda(), new Date(2026, 11, 11, 12, 0));
  assert.ok(!html.includes('<img src=x'), 'XSS tag ter-escape penuh');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'teks ditampilkan aman');

  const src = fs.readFileSync('docs/home/beranda-fokus.js', 'utf8');
  const kunci = new Set([
    'Prioritas utama #1…', 'Target penting #2…', 'Bonus fokus #3…',
    'Top 3 Fokus Hari Ini', '3 prioritas harian, carry-over & sinkron tugas',
  ]);
  for (const m of src.matchAll(/\btr\(\s*'((?:\\'|[^'])+)'\s*\)/g)) {
    kunci.add(m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n'));
  }
  const missEn = [...kunci].filter(k => !(k in EN));
  const missJa = [...kunci].filter(k => !(k in JA));
  assert.deepEqual(missEn, [], `Kunci EN belum ada: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `Kunci JA belum ada: ${missJa.join(', ')}`);
});

if (gagal > 0) {
  console.error(`\n✗ ${gagal} gagal, ${lolos} lulus.`);
  process.exit(1);
}
console.log(`\n✓ Semua ${lolos} uji Beranda Paket 5.2 (Top 3 Fokus Hari Ini) lulus!`);
