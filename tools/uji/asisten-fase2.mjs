/* Pengujian menyeluruh Asisten Karakter Hara — Fase 2 (Character Studio Pro):
   - Multi-karakter & 5 preset bawaan (buat, edit, duplikat, hapus, proteksi Hara, reset)
   - 6 Dimensi Kepribadian (validasi, deskripsi, slider UI)
   - Gaya Bicara, Quirks, Aturan Wajib/Larangan, Sapaan per Waktu {user}
   - Bank Contoh Dialog (Few-Shot) & pencocokan oleh Otak Instan 0 MB
   - Persona Anchor (auto & kustom) + posisi injeksi menjelang pesan terakhir + System Prompt Compiler
   - Ekspor & Impor Character Card V2 JSON (round-trip Hara V2 & kompatibilitas V2 komunitas)
   - Integrasi UI JSDOM: Quick Character Switcher, semua 5 tab Studio, navigasi Back ke 'asisten'
   - Paritas kamus i18n EN & JA 100% */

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
w.URL.createObjectURL = () => 'blob:studio/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const router = await import(`../../docs/core/router.js?v=${V}`);
const { go, kembali } = router;
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

const {
  daftarKarakter, karakterAktif, pilihKarakter, buatKarakter, simpanKarakter,
  duplikatKarakter, hapusKarakter, resetKarakterBawaan, resetCacheKarakter,
  susunPersonaAnchor, susunSystemPrompt, rakitPesanDenganAnchor, estimasiTokenTeks,
  eksporCharacterCardV2, imporCharacterCardV2,
  DIMENSI_META, IKON_AVATAR, WARNA_AKSEN_PRESET,
} = await import(`../../docs/asisten/karakter.js?v=${V}`);

const {
  prosesPesanInstan, buatSapaanKonteks, hiasBalasanKarakter,
} = await import(`../../docs/asisten/otak-instan.js?v=${V}`);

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

console.log('Uji Asisten Karakter Hara — Fase 2 (Character Studio Pro)');

await uji('5 Preset bawaan tersedia & CRUD multi-karakter (buat, edit, duplikat, hapus, reset)', () => {
  localStorage.clear();
  resetCacheKarakter();
  const awal = daftarKarakter();
  assert.equal(awal.length, 5);
  assert.equal(karakterAktif().id, 'maou-sylvaine');
  assert.equal(karakterAktif().tidakBisaDiubah, true);

  /* Karakter khusus Maou Sylvaine terlindungi dari hapus & ubah permanen */
  assert.equal(hapusKarakter('maou-sylvaine'), false);
  assert.equal(simpanKarakter('maou-sylvaine', { nama: 'Diubah' }), null);
  assert.equal(karakterAktif().nama, 'Maou Sylvaine');

  /* Buat karakter kustom */
  const kustom = buatKarakter({
    nama: 'Nami',
    tagline: 'Strategis kreatif tenang',
    panggilanUser: 'Kapten',
    aksen: '#2C7A7B',
    dimensi: { hangat: 75, santai: 40, humoris: 30, mendalam: 90, empatik: 65, proaktif: 85 },
  });
  assert.ok(kustom && kustom.id);
  assert.equal(karakterAktif().id, kustom.id);
  assert.equal(daftarKarakter().length, 6);

  /* Duplikat */
  const salin = duplikatKarakter(kustom.id);
  assert.ok(salin.nama.includes('Nami'));
  assert.equal(daftarKarakter().length, 7);

  /* Hapus karakter kustom berhasil */
  assert.equal(hapusKarakter(salin.id), true);
  assert.equal(hapusKarakter(kustom.id), true);
  assert.equal(daftarKarakter().length, 5);

  /* Edit & reset preset bawaan biasa (Sora) */
  simpanKarakter('preset-teman', { nama: 'Sora Modif', dimensi: { hangat: 10 } });
  assert.equal(daftarKarakter().find(x => x.id === 'preset-teman').nama, 'Sora Modif');
  resetKarakterBawaan('preset-teman');
  assert.equal(daftarKarakter().find(x => x.id === 'preset-teman').nama, 'Sora');
  assert.equal(daftarKarakter().find(x => x.id === 'preset-teman').dimensi.hangat, 92);
});

await uji('6 Dimensi Kepribadian, System Prompt Compiler, & Persona Anchor menjelang pesan terakhir', () => {
  const k = pilihKarakter('preset-mentor'); /* Aksara */
  const anchor = susunPersonaAnchor(k);
  assert.ok(anchor.includes('[Persona Anchor]'));
  assert.ok(anchor.includes('Aksara'));
  assert.ok(anchor.includes('proaktif'));

  const sysPrompt = susunSystemPrompt(k);
  assert.ok(sysPrompt.includes('# Identitas Karakter'));
  assert.ok(sysPrompt.includes('# Profil Kepribadian (6 Dimensi)'));
  assert.ok(sysPrompt.includes('# Contoh Gaya Dialog (Few-Shot)'));
  assert.ok(estimasiTokenTeks(sysPrompt) > 80);

  /* Rakit pesan untuk obrolan panjang — Persona Anchor HARUS tepat sebelum pesan terbaru */
  const riwayat = [
    { peran: 'user', teks: 'Halo' },
    { peran: 'assistant', teks: 'Halo, siap mulai?' },
    { peran: 'user', teks: 'Yuk atur prioritas' },
    { peran: 'assistant', teks: 'Baik, mari kita susun 3 target.' },
  ];
  const pesan = rakitPesanDenganAnchor(k, riwayat, 'Fokus ke proyek A hari ini');
  assert.equal(pesan[0].role, 'system');
  assert.equal(pesan[pesan.length - 1].role, 'user');
  assert.equal(pesan[pesan.length - 1].content, 'Fokus ke proyek A hari ini');
  assert.equal(pesan[pesan.length - 2].role, 'system');
  assert.ok(pesan[pesan.length - 2].content.includes('[Persona Anchor]'));

  /* Anchor kustom dan nonaktif */
  const kKustom = simpanKarakter(k.id, { personaAnchor: { aktif: true, teks: 'Anchor khusus mentor.' } });
  assert.equal(susunPersonaAnchor(kKustom), 'Anchor khusus mentor.');
  const kMati = simpanKarakter(k.id, { personaAnchor: { aktif: false } });
  assert.equal(susunPersonaAnchor(kMati), '');
  resetKarakterBawaan('preset-mentor');
});

await uji('Ekspor & Impor Character Card V2 JSON (round-trip Hara V2 & kompatibilitas V2 standar)', () => {
  const asal = buatKarakter({
    nama: 'Kaito',
    tagline: 'Partner belajar bahasa Jepang',
    panggilanUser: 'Rekan',
    aksen: '#6B5B9E',
    dimensi: { hangat: 84, santai: 72, humoris: 61, mendalam: 88, empatik: 79, proaktif: 91 },
    gayaBicara: {
      kataKhas: ['yosh', 'mantap'],
      polaKalimat: 'Ringan dengan selingan kosakata Jepang.',
      bahasaUtama: 'id',
      aturanWajib: ['Berikan 1 contoh kalimat setiap jawaban.'],
      larangan: ['Jangan pakai kata "mustahil".'],
      sapaan: { pagi: 'Ohayou{user}! Siap belajar hari ini?' },
    },
    contohDialog: [{ user: 'Susah kanji nih', asisten: 'Yosh! Mulai dari 3 kanji paling sering muncul dulu ya.' }],
    personaAnchor: { aktif: true, teks: 'Selalu semangat dan sisipkan 1 kosakata Jepang.' },
  });

  /* 1. Ekspor & Impor Round-trip Hara V2 */
  const card = eksporCharacterCardV2(asal);
  assert.equal(card.spec, 'chara_card_v2');
  assert.equal(card.spec_version, '2.0');
  assert.equal(card.data.name, 'Kaito');

  const hasilImpor = imporCharacterCardV2(JSON.stringify(card));
  assert.equal(hasilImpor.ok, true);
  const k2 = hasilImpor.karakter;
  assert.equal(k2.nama, 'Kaito');
  assert.equal(k2.aksen, '#6B5B9E');
  assert.equal(k2.dimensi.mendalam, 88);
  assert.deepEqual(k2.gayaBicara.kataKhas, ['yosh', 'mantap']);
  assert.equal(k2.contohDialog.length, 1);
  assert.equal(k2.personaAnchor.teks, 'Selalu semangat dan sisipkan 1 kosakata Jepang.');

  /* 2. Impor Character Card V2 standar komunitas (tanpa ekstensi Hara) */
  const cardKomunitas = {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: 'Luna',
      description: 'Seorang pustakawan malam yang menyukai astronomi.',
      personality: 'Tenang, puitis, dan bijak.',
      scenario: 'Menemani membaca di malam hari.',
      first_mes: 'Selamat datang di perpustakaan malam.',
      mes_example: '<START>\n{{user}}: Ceritakan soal bintang\n{{char}}: Setiap bintang yang kau lihat malam ini adalah cahaya dari masa lalu.',
      post_history_instructions: 'Jaga nada puitis dan tenang.',
    },
  };
  const rKom = imporCharacterCardV2(cardKomunitas);
  assert.equal(rKom.ok, true);
  assert.equal(rKom.karakter.nama, 'Luna');
  assert.equal(rKom.karakter.contohDialog.length, 1);
  assert.ok(rKom.karakter.contohDialog[0].asisten.includes('cahaya dari masa lalu'));
  assert.equal(rKom.karakter.personaAnchor.teks, 'Jaga nada puitis dan tenang.');

  /* 3. Validasi JSON tidak valid */
  assert.equal(imporCharacterCardV2('{rusak').ok, false);
  assert.equal(imporCharacterCardV2({ data: {} }).ok, false);

  hapusKarakter(asal.id);
  hapusKarakter(k2.id);
  hapusKarakter(rKom.karakter.id);
});

await uji('Otak Instan 0 MB: ganti karakter via chat, sapaan kustom {user}, Few-Shot, & filter larangan', async () => {
  pilihKarakter('preset-teman');
  simpanKarakter('preset-teman', { panggilanUser: 'Neko' });
  const sapa = buatSapaanKonteks({ faseWaktu: 'pagi', agendaHariIni: [], tugasAktif: [] });
  assert.ok(sapa.judul.includes('Neko'));

  /* Few-Shot Dialog Bank cocok langsung di mode 0 MB pada Maou Sylvaine */
  pilihKarakter('maou-sylvaine');
  const rFew = await prosesPesanInstan('Aku lagi capek banget hari ini');
  assert.equal(rFew.sumber, 'persona');
  assert.ok(rFew.teks.includes('tarik napas'));

  /* Filter larangan kata terlarang */
  const kLarang = buatKarakter({
    nama: 'FilterBot',
    gayaBicara: { larangan: ['Jangan pakai kata "terserah"'] },
  });
  const bersih = hiasBalasanKarakter('Ini terserah kamu saja.', {}, { karakter: kLarang });
  assert.equal(bersih.toLowerCase().includes('terserah'), false);
  hapusKarakter(kLarang.id);

  /* Ganti karakter lewat chat */
  const rGanti = await prosesPesanInstan('Ganti karakter ke Sora');
  assert.equal(karakterAktif().nama, 'Sora');
  assert.ok(rGanti.teks.includes('Sora'));

  /* Buka studio lewat chat */
  const rStudio = await prosesPesanInstan('Buka studio karakter');
  assert.equal(rStudio.toolDipakai, 'navigasi_buka');
  assert.equal(router.cur, 'asisten-studio');

  resetKarakterBawaan('preset-teman');
  pilihKarakter('maou-sylvaine');
});

await uji('UI JSDOM: Quick Character Switcher di Chat & 5 Tab penuh di Character Studio Pro', () => {
  go('asisten');
  assert.equal(router.cur, 'asisten');

  /* Buka Quick Character Switcher -> pindah ke Yuki -> cek aksen berubah */
  document.querySelector('[data-as="buka-pemilih-kar"]').click();
  assert.ok(document.querySelector('.as-kar-list'), 'Sheet pemilih karakter harus tampil');
  const btnYuki = document.querySelector('[data-as="ganti-kar"][data-id="preset-coach"]');
  assert.ok(btnYuki);
  btnYuki.click();
  assert.equal(karakterAktif().nama, 'Yuki');
  assert.ok(document.getElementById('as-page').getAttribute('style').includes('#6B5B9E'));

  /* Masuk ke Character Studio Pro secara opsional lewat menu Karakter & Privasi */
  document.querySelector('[data-as="buka-setelan"]').click();
  document.querySelector('[data-as="buka-studio"]').click();
  assert.equal(router.cur, 'asisten-studio');
  assert.ok(document.getElementById('cs-page'));

  /* Pindah ke Tab Kepribadian & geser slider */
  document.querySelector('[data-cs="tab"][data-tab="kepribadian"]').click();
  const sliderHangat = document.querySelector('[data-cs-dim="hangat"]');
  assert.ok(sliderHangat);
  sliderHangat.value = '95';
  sliderHangat.dispatchEvent(new Event('input', { bubbles: true }));
  assert.equal(karakterAktif().dimensi.hangat, 95);

  /* Pindah ke Tab Gaya & tambah quirk baru */
  document.querySelector('[data-cs="tab"][data-tab="gaya"]').click();
  const inpQuirk = document.getElementById('cs-add-quirk');
  inpQuirk.value = 'semangat!';
  document.querySelector('[data-cs="tambah-quirk"]').click();
  assert.ok(karakterAktif().gayaBicara.kataKhas.includes('semangat!'));

  /* Pindah ke Tab Contoh Dialog & tambah contoh baru */
  document.querySelector('[data-cs="tab"][data-tab="dialog"]').click();
  const awalDialog = karakterAktif().contohDialog.length;
  document.querySelector('[data-cs="tambah-dialog"]').click();
  assert.equal(karakterAktif().contohDialog.length, awalDialog + 1);

  /* Pindah ke Tab Anchor & Prompt -> pastikan pratinjau System Prompt terender */
  document.querySelector('[data-cs="tab"][data-tab="anchor"]').click();
  const preText = [...document.querySelectorAll('.cs-pre')].map(x => x.textContent).join('\n');
  assert.ok(preText.includes('# Identitas Karakter'));
  assert.ok(preText.includes('[Persona Anchor]'));

  /* Tombol kembali dari Studio harus pulang ke 'asisten' (relasi induk!) */
  kembali();
  assert.equal(router.cur, 'asisten');

  resetKarakterBawaan('preset-coach');
  pilihKarakter('maou-sylvaine');
});

await uji('Paritas i18n 100%: seluruh kunci Fase 1 & Fase 2 ada di EN & JA', () => {
  const berkas = [
    'docs/asisten/karakter.js',
    'docs/asisten/karakter-layar.js',
    'docs/asisten/otak-instan.js',
    'docs/asisten/layar.js',
    'docs/asisten/tools.js',
    'docs/asisten/index.js',
  ];
  const semuaKunci = new Set();
  for (const f of berkas) {
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\btr\('((?:\\.|[^'\\])*)'/g)) {
      semuaKunci.add(m[1].replace(/\\'/g, "'").replace(/\\"/g, '"'));
    }
  }
  for (const m of DIMENSI_META) {
    semuaKunci.add(m.kiri); semuaKunci.add(m.kanan);
    semuaKunci.add(m.ketKiri); semuaKunci.add(m.ketKanan);
  }
  for (const i of IKON_AVATAR) semuaKunci.add(i.label);
  for (const x of WARNA_AKSEN_PRESET) semuaKunci.add(x.nama);

  const hilangEn = [...semuaKunci].filter(k => !(k in EN));
  const hilangJa = [...semuaKunci].filter(k => !(k in JA));
  assert.deepEqual(hilangEn, [], `Kunci hilang di EN: ${hilangEn.join(', ')}`);
  assert.deepEqual(hilangJa, [], `Kunci hilang di JA: ${hilangJa.join(', ')}`);
  assert.equal(Object.keys(EN).length, Object.keys(JA).length);
});

console.log(`\nSelesai: ${lolos} lulus, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
process.exit(0);
