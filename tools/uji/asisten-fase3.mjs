/* Pengujian menyeluruh Asisten Karakter Hara — Fase 3 (Training Lab & Memori Bertingkat)
   + Perombakan Visual Chat AI + Progressive Disclosure + Anti-XSS + Privasi Catatan Terkunci */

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
w.URL.createObjectURL = () => 'blob:lab/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const router = await import(`../../docs/core/router.js?v=${V}`);
const { go } = router;
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

const { karakterAktif } = await import(`../../docs/asisten/karakter.js?v=${V}`);
const {
  daftarExemplar, tambahExemplar, hapusExemplar, cariExemplarRelevan,
  daftarLorebook, tambahLorebook, hapusLorebook, picuLorebook,
  ambilKurikulum, toggleCatatanKurikulum, tambahTagKurikulum,
  tambahDokumenKurikulum, cariMateriKurikulum, buatKuisKurikulum,
  daftarPlaybook, togglePlaybook, tambahPlaybookKustom, cocokkanPlaybookAktif,
  resetCacheLatihan,
} = await import(`../../docs/asisten/latihan.js?v=${V}`);
const {
  daftarProfilUser, tambahFaktaUser, ubahFaktaUser, hapusFaktaUser, deteksiPerintahIngat,
  daftarEpisodik, simpanRingkasanSesi, tambahEpisodikManual, cariEpisodikRelevan,
  resetCacheMemori,
} = await import(`../../docs/asisten/memori.js?v=${V}`);
const {
  rakitKonteksOptimal, aturBatasKonteks, batasKonteksAktif,
} = await import(`../../docs/asisten/konteks.js?v=${V}`);
const { prosesPesanInstan } = await import(`../../docs/asisten/otak-instan.js?v=${V}`);
const { kirimPesanPengguna } = await import(`../../docs/asisten/layar.js?v=${V}`);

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

console.log('=== UJI ASISTEN HARA FASE 3 (Training Lab, Memori 3-Lapis, Context Budget, & Redesign UI) ===');

await uji('1. Exemplar Bank (Correct & Teach) tersimpan & diprioritaskan Otak Instan', async () => {
  localStorage.clear();
  resetCacheLatihan();
  const k = karakterAktif();
  const ex = tambahExemplar(k.id, {
    pertanyaan: 'Bagaimana cara menyusun sprint mingguan proyek Hara?',
    jawabanIdeal: 'Bagi sprint Hara menjadi 3 tahap: Riset singkat 1 hari, Implementasi modular 3 hari, dan Uji regresi penuh 1 hari.',
    aturan: 'Selalu jelaskan dalam 3 tahap ringkas',
    penilaian: -1,
  });
  assert.ok(ex && ex.id);
  assert.equal(daftarExemplar(k.id).length, 1);

  const cocok = cariExemplarRelevan(k.id, 'cara menyusun sprint mingguan proyek Hara', 3);
  assert.equal(cocok.length, 1);
  assert.ok(cocok[0].skor >= 12);

  const res = await prosesPesanInstan('Bagaimana cara menyusun sprint mingguan proyek Hara?');
  assert.equal(res.sumber, 'latihan');
  assert.ok(res.teks.includes('Implementasi modular 3 hari'));

  assert.equal(hapusExemplar(k.id, ex.id), true);
  assert.equal(daftarExemplar(k.id).length, 0);
});

await uji('2. Lorebook Dinamis hanya terpicu saat kata kunci cocok & digunakan Otak Instan', async () => {
  const k = karakterAktif();
  const lore = tambahLorebook(k.id, {
    judul: 'Mesin Qwen3.5 Offline',
    kategori: 'proyek',
    kataKunci: 'qwen, llama, gguf',
    isi: 'Target mesin LLM lokal Hara adalah Qwen3.5 2B Q4_K_M melalui llama.cpp ARM64 NEON.',
    prioritas: 90,
  });
  assert.ok(lore && lore.id);
  assert.equal(picuLorebook(k.id, 'cuaca hari ini cerah').length, 0);
  const terpicu = picuLorebook(k.id, 'apa rencana model qwen gguf kita?');
  assert.equal(terpicu.length, 1);
  assert.equal(terpicu[0].judul, 'Mesin Qwen3.5 Offline');

  const res = await prosesPesanInstan('Jelaskan rencana model qwen dan gguf');
  assert.equal(res.sumber, 'lorebook');
  assert.ok(res.teks.includes('Q4_K_M'));
  hapusLorebook(k.id, lore.id);
});

await uji('3. Kurikulum (Knowledge Binding) menghormati privasi catatan terkunci & menghasilkan Kuis', async () => {
  const k = karakterAktif();
  const noteTerbuka = makeNote({
    title: 'Catatan Desain UI',
    tags: ['desain'],
    blocks: [makeBlock('p', 'Prinsip tipografi Hara menekankan kontras yang jelas dan jarak baca lapang. Warna aksen hanya dipakai pada titik fokus utama agar mata tetap nyaman.')],
  });
  const noteTerkunci = makeNote({
    title: 'Rahasia Sandi Pribadi',
    tags: ['desain'],
    blocks: [makeBlock('p', 'KODE_RAHASIA_9999 jangan pernah bocor ke asisten.')],
  });
  state.notes = [noteTerbuka, noteTerkunci];
  localStorage.setItem('hara.v1.kunci', JSON.stringify({ [noteTerkunci.id]: true }));

  toggleCatatanKurikulum(k.id, noteTerbuka.id);
  toggleCatatanKurikulum(k.id, noteTerkunci.id);
  tambahTagKurikulum(k.id, 'desain');
  tambahDokumenKurikulum(k.id, {
    judul: 'Modul Performa WebView',
    isi: 'Optimasi scroll seluler menghindari backdrop-filter berlapis dan memakai content-visibility auto pada kartu di bawah lipatan layar.',
  });

  const kur = ambilKurikulum(k.id);
  assert.equal(kur.dokumen.length, 1);

  const hasilAman = cariMateriKurikulum(k.id, 'KODE_RAHASIA_9999', 5);
  assert.equal(hasilAman.length, 0, 'Catatan terkunci TIDAK boleh terbaca oleh Kurikulum');

  const hasilCocok = cariMateriKurikulum(k.id, 'tipografi Hara dan performa WebView', 5);
  assert.ok(hasilCocok.length >= 1);

  const kuis = buatKuisKurikulum(k.id, 4);
  assert.ok(kuis.length >= 1);
  assert.ok(kuis.every(s => !s.kunciJawaban.includes('KODE_RAHASIA_9999')));
});

await uji('4. Skill Playbooks (bawaan & kustom) terpicu sesuai kata kunci', async () => {
  const k = karakterAktif();
  const awal = daftarPlaybook(k.id);
  assert.equal(awal.length, 5);
  togglePlaybook(k.id, 'ringkas-cornell', true);
  const pbKustom = tambahPlaybookKustom(k.id, {
    nama: 'Latihan Wawancara',
    pemicu: 'wawancara, interview',
    instruksi: 'Ajukan 1 pertanyaan behavioral metode STAR lalu beri evaluasi terstruktur.',
  });
  assert.ok(pbKustom && pbKustom.aktif);
  const aktif = cocokkanPlaybookAktif(k.id, 'bantu aku latihan wawancara kerja');
  assert.ok(aktif.some(p => p.nama === 'Latihan Wawancara'));
});

await uji('5. Memori Bertingkat 3-Lapis ("Ingat bahwa...", Profil User, & Memori Episodik)', async () => {
  resetCacheMemori();
  const det = deteksiPerintahIngat('Ingat bahwa panggil aku Naya dan aku suka kopi tubruk');
  assert.ok(det && det.isi.includes('Naya'));

  const resIngat = await prosesPesanInstan('Ingat bahwa aku sedang membangun aplikasi Hara untuk Android');
  assert.equal(resIngat.sumber, 'memori');
  assert.ok(daftarProfilUser().some(p => p.isi.includes('aplikasi Hara')));

  const faktaPin = tambahFaktaUser({ kategori: 'preferensi', isi: 'Selalu jawab dengan bahasa yang tenang', terkunci: true });
  ubahFaktaUser(faktaPin.id, { isi: 'Selalu jawab tenang dan ringkas' });
  assert.ok(daftarProfilUser()[0].terkunci);

  const resLihat = await prosesPesanInstan('Apa yang kamu ingat tentangku?');
  assert.equal(resLihat.sumber, 'memori');
  assert.ok(resLihat.teks.includes('Selalu jawab tenang dan ringkas'));

  const ep = simpanRingkasanSesi({
    id: 'sesi_test_1',
    judul: 'Rencana Optimasi Beranda',
    pesan: [
      { peran: 'user', teks: 'Beranda terasa agak lag saat digulir di ponsel' },
      { peran: 'assistant', teks: 'Kita optimalkan interval Pomodoro dan blur GPU.' },
      { peran: 'user', teks: 'Mantap, pakai content-visibility juga' },
      { peran: 'assistant', teks: 'Siap diterapkan.' },
    ],
  }, karakterAktif().id);
  assert.ok(ep && ep.judul === 'Rencana Optimasi Beranda');
  assert.ok(cariEpisodikRelevan('lag beranda ponsel', karakterAktif().id, 2).length >= 1);

  tambahEpisodikManual({ judul: 'Catatan Rilis', ringkasan: 'Target APK versi berikutnya akhir bulan.', karakterId: karakterAktif().id });
  assert.ok(daftarEpisodik(karakterAktif().id).length >= 2);
  assert.equal(hapusFaktaUser(faktaPin.id), true);
});

await uji('6. Context Budget Manager mengalokasikan token dalam batas 2K/4K/8K & menempatkan Persona Anchor di akhir', async () => {
  aturBatasKonteks(2048);
  assert.equal(batasKonteksAktif(), 2048);
  const riwayatPanjang = Array.from({ length: 35 }, (_, i) => ({
    peran: i % 2 === 0 ? 'user' : 'assistant',
    teks: `Pesan percakapan nomor ${i + 1} tentang desain aplikasi produktivitas offline dan efisiensi memori di perangkat seluler.`,
  }));

  const hasil = rakitKonteksOptimal({
    karakter: karakterAktif(),
    riwayatPesan: riwayatPanjang,
    pesanTerbaru: 'Tolong jelaskan rencana wawancara dan tipografi Hara',
    batasToken: 2048,
    cadanganJawaban: 512,
  });

  assert.ok(hasil.anggaran.total <= hasil.anggaran.ruangInput + 16, `Total token ${hasil.anggaran.total} melebihi ruangInput ${hasil.anggaran.ruangInput}`);
  assert.ok(hasil.anggaran.persen <= 100);
  const len = hasil.pesan.length;
  assert.equal(hasil.pesan[0].role, 'system');
  assert.equal(hasil.pesan[len - 1].role, 'user');
  assert.equal(hasil.pesan[len - 2].role, 'system', 'Persona Anchor harus berada tepat sebelum pesan user terbaru');
  aturBatasKonteks(4096);
});

await uji('7. UI Chat Redesign, Modal "Perbaiki & Ajari", Layar Opsional asisten-lab, & Anti-XSS', async () => {
  go('asisten');
  assert.equal(router.cur, 'asisten');
  assert.ok(document.querySelector('.as-ambient'), 'Soft ambient glow visual redesign hadir');
  assert.ok(document.querySelector('.as-welcome-aura'), 'Welcome Hero aura hadir');
  /* Pastikan Studio Pro & Lab Latihan tidak membanjiri topbar utama (progressive disclosure) */
  assert.equal(document.querySelectorAll('.as-top-acts .as-ico-btn').length, 3);

  /* Kirim pesan dengan muatan XSS untuk menguji sanitasi */
  await kirimPesanPengguna('Ingat bahwa nama panggilanku <img src=x onerror=alert(1)>');
  assert.equal(document.querySelectorAll('#as-feed img[onerror]').length, 0, 'XSS harus diblokir sepenuhnya');

  /* Klik tombol Ajari pada balasan AI & simpan lewat modal Perbaiki & Ajari */
  const btnAjari = document.querySelector('[data-as="buka-ajari"]');
  assert.ok(btnAjari, 'Tombol Ajari tersedia pada balasan AI');
  btnAjari.click();
  const formAjari = document.getElementById('as-form-ajari');
  assert.ok(formAjari, 'Modal Perbaiki & Ajari terbuka');
  formAjari.querySelector('[name="jawabanIdeal"]').value = 'Baik, sudah kucatat dengan aman!';
  formAjari.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(daftarExemplar(karakterAktif().id).some(x => x.jawabanIdeal.includes('kucatat dengan aman')));

  /* Buka layar opsional asisten-lab & uji navigasi semua 5 tab */
  go('asisten-lab');
  assert.equal(router.cur, 'asisten-lab');
  for (const tabId of ['exemplar', 'lorebook', 'kurikulum', 'playbook', 'memori']) {
    const tb = document.querySelector(`[data-lab-tab="${tabId}"]`);
    assert.ok(tb, `Tab ${tabId} harus ada di asisten-lab`);
    tb.click();
    assert.equal(tb.getAttribute('aria-selected'), 'true');
  }
  assert.ok(document.querySelector('.as-meter-bar'), 'Meteran Context Budget tampil di tab Memori');
  document.getElementById('as-lab-kembali').click();
  assert.equal(router.cur, 'asisten');
});

await uji('8. Paritas penuh kamus i18n EN & JA untuk seluruh kunci Fase 3', async () => {
  const kunciWajib = [
    'Lab Latihan & Memori', 'Perbaiki & Ajari', 'Ajari', 'Lorebook', 'Kurikulum',
    'Skill Playbooks', 'Profil User (Lapis 1)', 'Memori Episodik (Lapis 2)',
    'Anggaran Konteks (Context Budget)', 'Kustomisasi Opsional', 'Ringkas Cornell',
  ];
  for (const k of kunciWajib) {
    assert.ok(k in EN && EN[k], `Kunci EN hilang: ${k}`);
    assert.ok(k in JA && JA[k], `Kunci JA hilang: ${k}`);
  }
});

console.log(`\nSelesai: ${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exit(1);
