/* Uji Tahap 23.2 — UI Jiwa di layar chat (S5 chip recall, S6 kartu arc, S11 panel):
   1. Konteks mengekspos memoriRingkas = ingatan yang BENAR-BENAR masuk
      prompt (profil selalu; episodik hanya di luar sesi baru).
   2. Chip recall S5 merender kalimat organik formatRecallOrganik dan
      membuang cuplikan berpola rahasia; tanpa data tidak ada elemen.
   3. Normalisasi persistensi simpan.js menjaga recall (assistant-only,
      maks 2, terfilter rahasia) di semua jalur tulis pesan.
   4. Kartu arc S6 hanya tampil saat progresi opt-in aktif, dengan
      simpul tahap + bar kemajuan + petunjuk menuju tahap berikutnya.
   6. Kartu arc (S6) tinggal di lembar Karakter & Privasi, bukan menutupi feed chat.
   5. Panel Buku Catatan Maou (S11) me-list kompartemen aktif saja,
      sunting/hapus jalan lewat store yang sama dengan jalur chat,
      penolakan rahasia berlaku, dan keadaan kosong jujur. */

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

const { buatSesiBaru, tambahPesan, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const { tambahFaktaUser, tambahEpisodikManual, resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const {
  tulisBukuCatatanMaou, updateBukuCatatanMaou, hapusBukuCatatanMaou,
  daftarBukuCatatanMaou, resetCacheMemoriDalamUntukUji,
} = await import(`../../docs/asisten/memori-idb.js${q}`);
const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js${q}`);
const { chipRecall, kartuArcHubungan } = await import(`../../docs/asisten/soul-ui.js${q}`);
const { renderBukuCatatanMaou } = await import(`../../docs/asisten/buku-layar.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);

console.log('=== UJI 23.2: UI JIWA (S5 CHIP · S6 ARC · S11 PANEL) ===');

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
  resetCacheMemoriDalamUntukUji();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  kosongkanKonteksKerja();
  buatSesiBaru('Sesi uji 23.2');
}

/* U0 — Konteks: memoriRingkas mengikuti yang benar-benar disuntikkan. */
await uji('0. Konteks memoriRingkas: profil masuk, episodik tampil hanya di luar sesi baru', async () => {
  await siapkan();
  const f = tambahFaktaUser({ kategori: 'preferensi', isi: 'suka matcha' });
  assert.ok(f?.id, 'fakta profil harus tersimpan');
  tambahEpisodikManual({ judul: 'Ngopi sore', ringkasan: 'pernah cerita soal kopi tubruk di bandung' });

  const pembuka = rakitKonteksOptimal({
    riwayatPesan: [{ peran: 'user', teks: 'halo' }, { peran: 'assistant', teks: 'hai' }],
    pesanTerbaru: 'aku suka matcha, ingat nggak?',
    sertakanRag: false,
  });
  assert.ok(pembuka.dipicu.memoriRingkas.some(x => x.includes('matcha')), JSON.stringify(pembuka.dipicu.memoriRingkas));

  const sesiBaru = rakitKonteksOptimal({
    riwayatPesan: [],
    pesanTerbaru: 'aku suka matcha, ingat nggak?',
    sertakanRag: false,
  });
  assert.ok(!sesiBaru.dipicu.memoriRingkas.some(x => x.includes('kopi tubruk')), `episodik sesi baru harus tertahan: ${JSON.stringify(sesiBaru.dipicu.memoriRingkas)}`);
});

/* U1 — Chip S5: organik, terfilter rahasia, kosong berarti tanpa elemen. */
await uji('1. Chip recall organik + filter rahasia + kosong jujur', async () => {
  assert.ok(chipRecall({ recall: ['suka matcha'] }).includes('bukannya waktu itu kamu pernah cerita soal suka matcha'));
  const campur = chipRecall({ recall: ['suka matcha', 'password: abc123'] });
  assert.ok(campur.includes('suka matcha') && !campur.includes('password'), campur);
  assert.equal(chipRecall({}), '');
  assert.equal(chipRecall({ recall: [] }), '');
  assert.equal(chipRecall({ recall: ['   '] }), '');
});

/* U2 — Persistensi: recall dinormalisasi di gerbang simpan.js. */
await uji('2. Normalisasi recall: assistant-only, maks 2, rahasia dibuang', async () => {
  await siapkan();
  const sesi = buatSesiBaru('Sesi recall');
  const m = tambahPesan(sesi.id, {
    peran: 'assistant', teks: 'hai',
    recall: ['suka matcha', 'password: abc123', '  telur dadar  ', 'ketiga dibuang'],
  });
  assert.deepEqual(m.recall, ['suka matcha', 'telur dadar'], JSON.stringify(m.recall));
  const u = tambahPesan(sesi.id, { peran: 'user', teks: 'halo', recall: ['suka matcha'] });
  assert.equal(u.recall, undefined, 'recall pesan user tidak boleh disimpan');
});

/* U3 — Kartu arc S6: hanya opt-in; simpul, bar, dan petunjuk benar. */
await uji('3. Kartu arc: opt-in saja, tahap & kemajuan sesuai ambang', async () => {
  assert.equal(kartuArcHubungan(null), '');
  assert.equal(kartuArcHubungan({ aktif: false, tingkat: 'friend', skor: 50, jumlahGiliran: 50 }), '');

  const baru = kartuArcHubungan({ aktif: true, tingkat: 'stranger', skor: 0, jumlahGiliran: 0 });
  assert.ok(baru.includes('Baru kenal') && baru.includes('0 interaksi'), baru);
  assert.ok(baru.includes('3 lagi menuju Kenalan'), baru);
  assert.ok(baru.includes('width:0%'), baru);

  const kenalan = kartuArcHubungan({ aktif: true, tingkat: 'acquaintance', skor: 5, jumlahGiliran: 5 });
  assert.ok(kenalan.includes('Kenalan') && kenalan.includes('5 interaksi'), kenalan);
  assert.ok(kenalan.includes('7 lagi menuju Teman (Platonis)'), kenalan);
  assert.ok(kenalan.includes('width:22%'), kenalan);

  const teman = kartuArcHubungan({ aktif: true, tingkat: 'friend', skor: 12, jumlahGiliran: 12 });
  assert.ok(teman.includes('Teman (Platonis)'), teman);
  assert.ok(teman.includes('Tahap tertinggi sudah tercapai'), teman);
  assert.ok(teman.includes('width:100%'), teman);
  assert.equal((teman.match(/as-arc-node aktif/g) || []).length, 1, 'tepat satu simpul aktif');
});

/* U4 — Panel S11: kompartemen aktif saja, CRUD via store, rahasia ditolak. */
await uji('4. Panel Buku Catatan: isolasi kompartemen, edit/hapus, kosong jujur', async () => {
  await siapkan();
  const entri = await tulisBukuCatatanMaou({ isi: 'hari ini hujan deras di sore hari', mood: 'sedih' });
  assert.ok(entri?.id, 'entri ordinary harus tersimpan');
  await tulisBukuCatatanMaou({ isi: 'catatan owner privat sekali', mood: 'nyaman', kompartemen: 'owner' });

  let html = renderBukuCatatanMaou();
  assert.ok(html.includes('hari ini hujan deras'), 'entri ordinary tampil');
  assert.ok(!html.includes('catatan owner privat'), 'entri owner tidak boleh bocor ke panel ordinary');
  assert.ok(html.includes('Sedih'), 'chip mood tampil');

  const ubah = await updateBukuCatatanMaou(entri.id, { isi: 'hari ini cerah setelah hujan' });
  assert.ok(ubah?.isi.includes('cerah'), 'sunting harus berhasil');
  const rahasia = await updateBukuCatatanMaou(entri.id, { isi: 'password: abcdef' });
  assert.equal(rahasia, null, 'sunting berrahasia harus ditolak store');
  html = renderBukuCatatanMaou();
  assert.ok(html.includes('cerah setelah hujan') && !html.includes('hujan deras di sore'), 'panel mencerminkan suntingan');

  assert.equal(await hapusBukuCatatanMaou(entri.id), true);
  html = renderBukuCatatanMaou();
  assert.ok(html.includes('Belum ada catatan harian.'), 'keadaan kosong jujur setelah hapus');
  assert.equal(daftarBukuCatatanMaou({ kompartemen: 'owner' }).length, 1, 'entri owner tidak ikut terhapus');
});

/* U5 — Penempatan (umpan balik perangkat nyata): kartu arc TIDAK lagi
   dipasang di atas feed chat; ia tinggal di lembar Karakter & Privasi. */
await uji('5. Kartu arc tinggal di lembar setelan, bukan menutupi feed chat', async () => {
  const src = fs.readFileSync('docs/asisten/layar.js', 'utf8');
  const panggilan = 'kartuArcHubungan(ambilFamiliarity(karakter.id))';
  assert.equal(src.split(panggilan).length - 1, 1, 'pemasangan kartu arc tepat satu tempat');
  const idxArc = src.indexOf(panggilan);
  const idxSetelan = src.indexOf('function htmlSetelan');
  const idxFeed = src.indexOf('<main class="as-feed"');
  assert.ok(idxSetelan > 0 && idxArc > idxSetelan, 'arc dipasang sesudah awal htmlSetelan');
  assert.ok(!src.slice(Math.max(0, idxFeed - 400), idxFeed).includes('kartuArcHubungan'), 'tepat di atas feed tidak ada lagi kartu arc');
  assert.ok(src.includes('function htmlSetelan'), 'lembar setelan ada');
});

console.log(`\n=== SELESAI: ${lulus}/6 UJI 23.2 LULUS ===`);
