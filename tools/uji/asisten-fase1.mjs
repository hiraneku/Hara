/* Pengujian menyeluruh Asisten Karakter Hara — Fase 1:
   - Penyimpanan multi-sesi & preferensi karakter
   - Parser tanggal & jam alami multilingual (ID / EN / JA)
   - Kalkulator presisi aman (0% eval)
   - RAG Lokal + jaminan privasi (catatan terkunci & sampah tidak pernah bocor)
   - Unified Tool Registry (Catatan, Kalender, Tugas, Musik, Tema, Bahasa, Navigasi, Ringkasan)
   - Pengaman konfirmasi 1-ketuk untuk aksi destruktif
   - Integrasi UI JSDOM (anti-XSS, kirim pesan, drawer riwayat, sheet setelan, Back handler)
   - Paritas kamus i18n EN/JA 100% */

import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:asisten/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];

await import(`../../docs/app.js?v=${V}`);

const { state, save } = await import(`../../docs/core/store.js?v=${V}`);
const router = await import(`../../docs/core/router.js?v=${V}`);
const { go } = router;
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

const {
  buatSesiBaru, sesiAktif, daftarSesi, tambahPesan, cariRiwayatSesi,
  pintasanSesi, aturPintasanSesi, hapusSesi, ambilPrefAsisten, ubahPrefAsisten, resetCacheAsisten,
} = await import(`../../docs/asisten/simpan.js?v=${V}`);
const {
  cariVaultLokal, kumpulkanLivingContext, ringkasTeksCatatan, daftarTugasTerbuka,
} = await import(`../../docs/asisten/rag-lokal.js?v=${V}`);
const {
  daftarSkemaTools, jalankanTool, hitungEkspresiAman,
} = await import(`../../docs/asisten/tools.js?v=${V}`);
const {
  uraiTanggalJamAlami, analisisIntent, prosesPesanInstan,
} = await import(`../../docs/asisten/otak-instan.js?v=${V}`);
const {
  kirimPesanPengguna, renderTeksAman,
} = await import(`../../docs/asisten/layar.js?v=${V}`);
const { tanganiKembaliAsisten } = await import(`../../docs/asisten/index.js?v=${V}`);
const T = await import(`../../docs/musik/tidur.js?v=${V}`);
const EQ = await import(`../../docs/musik/eq.js?v=${V}`);

let lolos = 0;
let gagal = 0;

async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  OK  ${nama}`);
    lolos++;
  } catch (e) {
    console.error(`  FAIL ${nama}:`, e?.stack || e);
    gagal++;
  }
}

console.log('Uji Asisten Karakter Hara — Fase 1');

/* 1. Multi-sesi & Preferensi */
await uji('Multi-sesi: buat sesi, judul otomatis, cari riwayat, & hapus', () => {
  localStorage.clear();
  resetCacheAsisten();
  const s1 = buatSesiBaru();
  tambahPesan(s1.id, { peran: 'user', teks: 'Catat ide proyek desain Hara' });
  assert.equal(sesiAktif().judul, 'Catat ide proyek desain Hara');
  const s2 = buatSesiBaru('Riset Audio');
  tambahPesan(s2.id, { peran: 'user', teks: 'Preset bass untuk musik' });
  assert.equal(daftarSesi().length, 2);
  assert.equal(cariRiwayatSesi('proyek').length, 1);
  assert.equal(cariRiwayatSesi('bass').length, 1);
  assert.equal(hapusSesi(s1.id), true);
  assert.equal(daftarSesi().length, 1);
});

await uji('Preferensi karakter tersimpan dan dinormalisasi aman', () => {
  const p = ubahPrefAsisten({ namaKarakter: 'Sora', panggilanUser: 'Neku', gaya: 'santai', izinMood: false });
  assert.equal(p.namaKarakter, 'Sora');
  assert.equal(p.panggilanUser, 'Neku');
  assert.equal(p.gaya, 'santai');
  assert.equal(p.izinMood, false);
  resetCacheAsisten();
  assert.equal(ambilPrefAsisten().namaKarakter, 'Sora');
  ubahPrefAsisten({ namaKarakter: 'Hara', panggilanUser: '', gaya: 'hangat', izinMood: true });
});

/* 2. Parser Tanggal & Jam Alami ID/EN/JA */
await uji('Parser tanggal & jam alami ID/EN/JA akurat', () => {
  const dasar = new Date(2026, 11, 11, 9, 0, 0); /* 2026-12-11 (Jumat) */
  const a = uraiTanggalJamAlami('rapat produk besok jam 14.30', dasar);
  assert.equal(a.tanggalIso, '2026-12-12');
  assert.equal(a.jam, '14:30');
  assert.equal(a.sisa, 'rapat produk');

  const b = uraiTanggalJamAlami('makan malam lusa pukul 8 malam', dasar);
  assert.equal(b.tanggalIso, '2026-12-13');
  assert.equal(b.jam, '20:00');

  const c = uraiTanggalJamAlami('demo client tomorrow at 2:30 pm', dasar);
  assert.equal(c.tanggalIso, '2026-12-12');
  assert.equal(c.jam, '14:30');

  const d = uraiTanggalJamAlami('会議 明日 9時30分', dasar);
  assert.equal(d.tanggalIso, '2026-12-12');
  assert.equal(d.jam, '09:30');

  const e = uraiTanggalJamAlami('ulang tahun 25 Desember', dasar);
  assert.equal(e.tanggalIso, '2026-12-25');
});

/* 3. Kalkulator Aman */
await uji('Kalkulator aman tanpa eval mendukung operator & persen', () => {
  assert.equal(hitungEkspresiAman('25000 * 3 + 5000'), 80000);
  assert.equal(hitungEkspresiAman('(10 + 5) * 2'), 30);
  assert.equal(hitungEkspresiAman('200000 * 15%'), 30000);
  assert.equal(hitungEkspresiAman('10 / 0'), null);
  assert.equal(hitungEkspresiAman('process.exit(1)'), null);
});

/* 4. RAG Lokal & Privasi Catatan Terkunci/Sampah */
await uji('RAG Lokal menemukan catatan relevan & TIDAK membocorkan catatan terkunci/sampah', () => {
  const terkunci = makeNote({
    title: 'Brankas Sandi Rahasia',
    blocks: [makeBlock({ type: 'paragraph', content: 'Kode rahasia liburan 998877 tidak boleh bocor.' })],
  });
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ [terkunci.id]: { hash: 'x', garam: 'y' } }));
  state.notes = [
    makeNote({
      title: 'Rencana Liburan Bali',
      tags: ['travel'],
      blocks: [
        makeBlock({ type: 'paragraph', content: 'Pesan tiket pesawat dan hotel di Ubud minggu depan.' }),
        makeBlock({ type: 'todo', content: 'Siapkan kamera dan charger' }),
      ],
    }),
    terkunci,
    makeNote({
      title: 'Draf Liburan Lama',
      deletedAt: Date.now(),
      blocks: [makeBlock({ type: 'paragraph', content: 'Catatan liburan lama yang sudah dibuang ke sampah.' })],
    }),
  ];
  save();

  const hasil = cariVaultLokal('liburan');
  assert.equal(hasil.catatan.length, 1);
  assert.equal(hasil.catatan[0].judul, 'Rencana Liburan Bali');

  const rahasia = cariVaultLokal('998877');
  assert.equal(rahasia.catatan.length, 0);

  const ringkas = ringkasTeksCatatan(state.notes[0], 2);
  assert.ok(ringkas.includes('Ubud'));

  const tugas = daftarTugasTerbuka();
  assert.equal(tugas.length, 1);
  assert.ok(tugas[0].teks.includes('kamera'));
});

/* 5. Tool Registry: Catatan, Kalender, Tugas, Musik, Tema, Bahasa */
await uji('Tool Registry terdaftar lengkap dan siap dipakai Fase 4 LLM', () => {
  const skema = daftarSkemaTools();
  assert.ok(skema.length >= 16);
  const hapusTool = skema.find(x => x.id === 'catatan_hapus');
  assert.equal(hapusTool?.destruktif, true);
});

await uji('Tool Catatan: buat, tambah isi, cari, & ringkas', async () => {
  const rBuat = await prosesPesanInstan('Buat catatan Belanja Bulanan: Susu; Kopi; Roti');
  assert.equal(rBuat.toolDipakai, 'catatan_buat');
  assert.ok(rBuat.aksi.some(a => a.jenis === 'buka-catatan'));
  assert.ok(state.notes.some(n => n.title === 'Belanja Bulanan'));

  const rTambah = await prosesPesanInstan('Tambahkan Telur ke catatan Belanja Bulanan');
  assert.equal(rTambah.toolDipakai, 'catatan_tambah_isi');
  const n = state.notes.find(x => x.title === 'Belanja Bulanan');
  assert.ok(n.blocks.some(b => String(b.content).includes('Telur')));

  const rRingkas = await prosesPesanInstan('Ringkas catatan Belanja Bulanan');
  assert.equal(rRingkas.toolDipakai, 'catatan_ringkas');
  assert.ok(rRingkas.teks.includes('Susu'));
});

await uji('Tool Destruktif: hapus catatan WAJIB butuh konfirmasi 1-ketuk dulu', async () => {
  const sebelum = state.notes.filter(n => !n.deletedAt).length;
  const r1 = await prosesPesanInstan('Hapus catatan Belanja Bulanan');
  assert.equal(r1.toolDipakai, 'catatan_hapus');
  assert.ok(r1.konfirmasi && r1.konfirmasi.status === 'menunggu');
  /* Pastikan BELUM terhapus sebelum disetujui! */
  assert.equal(state.notes.filter(n => !n.deletedAt).length, sebelum);

  const r2 = await jalankanTool(r1.konfirmasi.tool, r1.konfirmasi.args, { sudahKonfirmasi: true });
  assert.equal(r2.ok, true);
  assert.equal(state.notes.filter(n => !n.deletedAt).length, sebelum - 1);
});

await uji('Tool Kalender & Tugas: tambah agenda alami, lihat jadwal, tambah & selesaikan tugas', async () => {
  state.acaraKalender = [];
  const dasar = new Date(2026, 11, 11, 10, 0, 0);
  const rAg = await prosesPesanInstan('Jadwalkan Review Desain hari ini jam 15.00', { sekarang: dasar });
  assert.equal(rAg.toolDipakai, 'kalender_tambah_agenda');
  assert.equal(state.acaraKalender.length, 1);
  assert.equal(state.acaraKalender[0].judul, 'Review Desain');

  const rJdw = await prosesPesanInstan('Apa jadwalku hari ini?', { sekarang: dasar });
  assert.equal(rJdw.toolDipakai, 'kalender_lihat_jadwal');
  assert.ok(rJdw.teks.includes('Review Desain'));

  const rTgs = await prosesPesanInstan('Tambah tugas Kirim laporan mingguan besok jam 09.00', { sekarang: dasar });
  assert.equal(rTgs.toolDipakai, 'tugas_tambah');
  assert.ok(daftarTugasTerbuka().some(t => t.teks.includes('Kirim laporan mingguan')));

  const rDone = await prosesPesanInstan('Selesaikan tugas Kirim laporan mingguan');
  assert.equal(rDone.toolDipakai, 'tugas_selesai');
  assert.equal(daftarTugasTerbuka().some(t => t.teks.includes('Kirim laporan mingguan')), false);
});

await uji('Tool Musik: Sleep Timer & Preset EQ langsung aktif di mesin Hara', async () => {
  const rSleep = await prosesPesanInstan('Pasang sleep timer 25 menit');
  assert.equal(rSleep.toolDipakai, 'musik_sleep_timer');
  assert.ok(T.tidurInfo().aktif);

  const rBatal = await prosesPesanInstan('Batalkan sleep timer');
  assert.equal(rBatal.toolDipakai, 'musik_sleep_timer');
  assert.equal(T.tidurInfo().aktif, false);

  const rEq = await prosesPesanInstan('Aktifkan EQ bass');
  assert.equal(rEq.toolDipakai, 'musik_eq_preset');
  assert.equal(EQ.ambilEq().aktif, true);
  assert.equal(EQ.ambilEq().bypass, false);
  assert.equal(EQ.ambilEq().gain[0], 6);
});

await uji('Tool Sistem: tema gelap/terang, navigasi layar, kalkulator, & ringkasan harian', async () => {
  const rDark = await prosesPesanInstan('Mode gelap');
  assert.equal(rDark.toolDipakai, 'sistem_tema');
  assert.equal(document.documentElement.getAttribute('data-theme'), 'dark');

  const rLight = await prosesPesanInstan('Switch to light mode');
  assert.equal(rLight.toolDipakai, 'sistem_tema');
  assert.equal(document.documentElement.getAttribute('data-theme'), 'light');

  const rCalc = await prosesPesanInstan('Berapa 15% dari 200000?');
  assert.equal(rCalc.toolDipakai, 'kalkulator');
  assert.ok(rCalc.teks.includes('30.000'));

  const rSum = await prosesPesanInstan('Ringkasan hari ini');
  assert.equal(rSum.toolDipakai, 'hara_ringkasan');
  assert.ok(rSum.teks.includes('Ringkasan Hari Ini'));

  const rNav = await prosesPesanInstan('Buka Studio Piksel');
  assert.equal(rNav.toolDipakai, 'navigasi_buka');
  assert.equal(router.cur, 'pixel');
});

await uji('Otak Instan: fallback RAG & Living Context bekerja lintas bahasa', async () => {
  const lc = kumpulkanLivingContext(new Date(2026, 11, 11, 8, 15, 0));
  assert.equal(lc.faseWaktu, 'pagi');
  assert.equal(lc.jamLabel, '08:15');

  const rRag = await prosesPesanInstan('Ubud pesawat');
  assert.equal(rRag.sumber, 'rag');
  assert.ok(rRag.teks.includes('Rencana Liburan Bali'));

  const rSapa = await prosesPesanInstan('Halo');
  assert.equal(rSapa.sumber, 'konteks');
  assert.ok(rSapa.teks.length > 5);

  const intentJa = analisisIntent('ダークモード');
  assert.equal(intentJa.tool, 'sistem_tema');
  assert.equal(intentJa.args.mode, 'dark');
});

/* 6. Integrasi UI JSDOM + Anti-XSS + Drawer/Sheet + Hardware Back */
await uji('UI Asisten JSDOM: buka layar, anti-XSS, kirim pesan, konfirmasi batal, & tombol Back', async () => {
  go('asisten');
  assert.equal(router.cur, 'asisten');
  assert.equal(document.getElementById('back').style.display, 'grid');
  assert.equal(document.getElementById('bnav').classList.contains('hide'), true);

  /* Anti-XSS pada renderer markdown */
  const htmlAman = renderTeksAman('**Halo** <img src=x onerror=alert(1)> `kode`');
  const frag = document.createElement('template');
  frag.innerHTML = htmlAman;
  assert.equal(frag.content.querySelector('strong')?.textContent, 'Halo');
  assert.ok(htmlAman.includes('<code class="as-code">kode</code>'));
  assert.equal(htmlAman.includes('<img'), false);

  /* Kirim pesan hapus -> munculkan kartu konfirmasi -> klik Batal */
  await kirimPesanPengguna('Hapus catatan Rencana Liburan Bali');
  const btnBatal = document.querySelector('[data-as="konf-batal"]');
  assert.ok(btnBatal, 'Tombol batal konfirmasi harus tampil');
  btnBatal.click();
  assert.ok(state.notes.some(n => n.title === 'Rencana Liburan Bali' && !n.deletedAt), 'Catatan tetap aman saat dibatalkan');

  /* Buka drawer riwayat -> tutup via tanganiKembaliAsisten */
  document.querySelector('[data-as="buka-drawer"]').click();
  const pin = document.querySelector('.as-sesi-pin');
  pin.click();
  assert.equal(pin.getAttribute('aria-pressed'), 'true');
  assert.equal(pintasanSesi('ordinary').id, pin.dataset.id);
  assert.equal(aturPintasanSesi('owner', pin.dataset.id), false);
  assert.equal(pintasanSesi('owner'), null);
  pin.click();
  assert.equal(pintasanSesi('ordinary'), null);
  assert.equal(tanganiKembaliAsisten(), true);
  assert.equal(document.querySelector('.as-drawer'), null);

  /* Buka sheet setelan karakter -> tutup via tanganiKembaliAsisten */
  document.querySelector('[data-as="buka-setelan"]').click();
  assert.ok(document.querySelector('.as-sheet'), 'Sheet karakter terbuka');
  assert.equal(tanganiKembaliAsisten(), true);
  assert.equal(document.querySelector('.as-sheet'), null);
});

/* 7. Paritas kamus i18n EN & JA untuk seluruh modul Asisten */
await uji('Paritas i18n: semua kunci tr() di docs/asisten/* tersedia di EN & JA', () => {
  const berkas = ['docs/asisten/tools.js', 'docs/asisten/otak-instan.js', 'docs/asisten/layar.js', 'docs/asisten/index.js'];
  const hilangEn = [];
  const hilangJa = [];
  for (const f of berkas) {
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\btr\('((?:\\.|[^'\\])*)'/g)) {
      const k = m[1].replace(/\\'/g, "'").replace(/\\"/g, '"');
      if (!(k in EN)) hilangEn.push(k);
      if (!(k in JA)) hilangJa.push(k);
    }
  }
  assert.deepEqual(hilangEn, [], `Kunci hilang di EN: ${hilangEn.join(', ')}`);
  assert.deepEqual(hilangJa, [], `Kunci hilang di JA: ${hilangJa.join(', ')}`);
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Jumlah kunci EN dan JA harus sama');
});

console.log(`\nSelesai: ${lolos} lulus, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
