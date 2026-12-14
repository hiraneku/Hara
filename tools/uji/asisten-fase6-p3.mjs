/* Uji regresi Asisten Karakter Hara — Fase 6 Prioritas 3 (6.9–6.10):
   1. 6.9 Inspektor Prompt Penuh: payload aktual, rincian token per lapisan, Lorebook terpicu, & posisi Author's Note.
   2. 6.9 Consistency Test Bench: skor 0–100, uji identitas/efisiensi, Lorebook multi-turn, & deteksi pelanggaran Larangan (Never Say).
   3. 6.10 Konversi Markdown -> blok asli Catatan Hara (heading, bullet, ordered-list, todo, quote, code, divider, paragraph) + anti-XSS.
   4. 6.10 Simpan Balasan AI ke Catatan Baru & Tempel ke Catatan Aktif + proteksi catatan terkunci.
   5. Paritas 100% kamus i18n EN & JA untuk seluruh kunci tr() pada docs/asisten/*.js. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.FormData = dom.window.FormData;

const verMatch = fs.readFileSync('docs/asisten/simpan-catatan.js', 'utf8').match(/\?v=\d+/);
const vq = verMatch ? verMatch[0] : '';

const { state } = await import(`../../docs/core/store.js${vq}`);
const { findNote } = await import(`../../docs/notes/model.js${vq}`);
const {
  buatKarakter, pilihKarakter, resetCacheKarakter,
} = await import(`../../docs/asisten/karakter.js${vq}`);
const { tambahLorebook } = await import(`../../docs/asisten/latihan.js${vq}`);
const {
  inspeksiPromptPenuh, jalankanConsistencyBench,
} = await import(`../../docs/asisten/inspektor.js${vq}`);
const {
  markdownKeBlokCatatan, saranJudulDariBalasan, simpanBalasanKeCatatan, daftarCatatanTujuan,
} = await import(`../../docs/asisten/simpan-catatan.js${vq}`);
const { EN } = await import(`../../docs/core/bahasa-en.js${vq}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js${vq}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log('  ✓', nama);
  lulus++;
}

console.log('=== Uji Fase 6 Prioritas 3 (6.9–6.10) ===');

/* 1. 6.9 Inspektor Prompt Penuh */
await uji('6.9 Inspektor Prompt Penuh: payload aktual, rincian token, pemicu Lorebook, & Author Note', () => {
  resetCacheKarakter();
  const kar = buatKarakter({
    nama: 'Aoi Arsiparis',
    tagline: 'Penjaga perpustakaan senja',
    peran: 'Membantu merapikan riset dan cerita sejarah.',
    backstory: 'Tinggal di menara jam tua dekat pelabuhan.',
    relasi: { status: 'Rekan riset', tingkatAkrab: 80, moodDefault: 'Tenang' },
    authorsNote: { aktif: true, teks: 'Jawab terstruktur dengan nada hangat.', kedalaman: 1 },
  });
  tambahLorebook(kar.id, {
    judul: 'Menara Jam Pelabuhan',
    kategori: 'lokasi',
    kataKunci: ['menara', 'pelabuhan'],
    isi: 'Menara jam berdiri sejak 1924 menghadap teluk.',
    prioritas: 90,
  });

  const insp = inspeksiPromptPenuh(kar, { pesanUji: 'Ceritakan tentang menara di pelabuhan.' });
  assert.ok(insp.pesan.length >= 4, 'payload berisi system, riwayat, Author Note, & user');
  assert.ok(insp.dipicu.lorebook.some(l => l.judul === 'Menara Jam Pelabuhan'), 'Lorebook terpicu pada pesan uji');
  assert.ok(insp.pesan.some(m => m.role === 'system' && m.content.includes("[Author's Note]")), 'Author Note terlihat di payload');
  assert.ok(insp.anggaran.persona > 0 && insp.anggaran.lorebook > 0 && insp.anggaran.authorsNote > 0, 'rincian token per lapisan akurat');
});

/* 2. 6.9 Consistency Test Bench */
await uji('6.9 Consistency Test Bench: skor 0–100 & deteksi pelanggaran Larangan (Never Say)', async () => {
  resetCacheKarakter();
  const karBersih = buatKarakter({
    nama: 'Sena Uji',
    tagline: 'Teman belajar fokus',
    peran: 'Menemani sesi belajar singkat.',
    backstory: 'Suka kopi hitam dan buku catatan grid.',
    gayaBicara: { larangan: ['Jangan pakai kata "terserah"'] },
    contohDialog: [{ user: 'Aku capek nih', asisten: 'Istirahat sebentar lima menit dulu ya.' }],
    authorsNote: { aktif: true, teks: 'Ringkas dan suportif.', kedalaman: 2 },
    relasi: { status: 'Teman belajar', tingkatAkrab: 75, moodDefault: 'Suportif' },
  });
  tambahLorebook(karBersih.id, {
    judul: 'Kafe Kopi',
    kataKunci: ['kopi'],
    isi: 'Kafe favorit berada di sudut jalan.',
  });

  const benchOk = await jalankanConsistencyBench(karBersih, { pesanKustom: 'Aku capek nih' });
  assert.ok(benchOk.skor >= 90, `skor karakter sehat tinggi (dapat ${benchOk.skor})`);
  assert.equal(benchOk.gagal, 0, 'tidak ada cek gagal');
  assert.ok(benchOk.balasanSampel.length > 0, 'menghasilkan balasan sampel simulasi');

  /* Uji deteksi pelanggaran larangan */
  const karLanggar = buatKarakter({
    nama: 'Langgar Uji',
    peran: 'Uji pelanggaran larangan',
    gayaBicara: { larangan: ['Jangan pakai kata "terserah"'] },
    contohDialog: [{ user: 'Pilih yang mana?', asisten: 'Ya terserah kamu aja deh.' }],
  });
  const benchFail = await jalankanConsistencyBench(karLanggar, { pesanKustom: 'Pilih yang mana?' });
  const cekLar = benchFail.cek.find(c => c.id === 'larangan');
  assert.equal(cekLar?.status, 'gagal', 'Consistency Bench mendeteksi frasa terlarang pada balasan');
});

/* 3. 6.10 Konversi Markdown -> Blok Asli Catatan Hara + Anti-XSS */
await uji('6.10 Konversi Markdown -> blok asli Catatan Hara (heading, todo, list, quote, code, divider) & anti-XSS', () => {
  const md = [
    '## Rencana Riset',
    '',
    '> Fokus pada kualitas data.',
    '- [ ] Kumpulkan referensi',
    '- [x] Buat kerangka',
    '- Poin penting dengan **tebal**',
    '1. Langkah pertama',
    '---',
    '```js',
    'const x = "<script>evil()</script>";',
    '```',
  ].join('\n');

  const blocks = markdownKeBlokCatatan(md);
  const types = blocks.map(b => b.type);
  assert.deepEqual(types, ['heading', 'quote', 'todo', 'todo', 'bullet', 'ordered-list', 'divider', 'code']);
  assert.equal(blocks[0].meta.level, 2);
  assert.equal(blocks[2].meta.checked, false);
  assert.equal(blocks[3].meta.checked, true);
  assert.equal(blocks[7].meta.lang, 'js');
  assert.ok(!blocks[7].content.includes('<script>'), 'konten kode aman anti-XSS');
});

/* 4. 6.10 Simpan Balasan AI -> Catatan Baru, Tempel ke Catatan Aktif, & Proteksi Catatan Terkunci */
await uji('6.10 Simpan Balasan AI ke Catatan Baru & Tempel ke Catatan + proteksi catatan terkunci', () => {
  const jmlAwal = state.notes.length;
  const judulSaran = saranJudulDariBalasan('# Ringkasan Rapat\n- Poin A', { namaKarakter: 'Hara' });
  assert.equal(judulSaran, 'Ringkasan Rapat');

  /* Simpan catatan baru */
  const resBaru = simpanBalasanKeCatatan({
    teks: '## Ringkasan\n- Selesaikan modul prioritas 3\n- Uji regresi penuh',
    judul: 'Ringkasan Sprint',
    mode: 'baru',
    namaKarakter: 'Hara',
  });
  assert.equal(resBaru.ok, true);
  assert.equal(state.notes.length, jmlAwal + 1, 'catatan baru ditambahkan ke Vault');
  const noteBaru = findNote(resBaru.noteId);
  assert.ok(noteBaru && noteBaru.tags.includes('asisten'), 'catatan baru bertag #asisten');
  assert.ok(noteBaru.blocks.length >= 4, 'blok markdown + sumber tersimpan lengkap');

  /* Tempel ke catatan yang ada */
  const blokSebelum = noteBaru.blocks.length;
  const resTempel = simpanBalasanKeCatatan({
    teks: 'Tambahan tindak lanjut minggu depan.',
    mode: 'tempel',
    noteId: noteBaru.id,
    namaKarakter: 'Hara',
  });
  assert.equal(resTempel.ok, true);
  assert.ok(noteBaru.blocks.length > blokSebelum + 1, 'divider + blok baru ditempel ke catatan tujuan');

  /* Proteksi privasi: menolak menempel ke catatan terkunci */
  noteBaru.locked = true;
  const daftarTujuan = daftarCatatanTujuan(20);
  assert.ok(!daftarTujuan.some(x => x.id === noteBaru.id), 'catatan terkunci disembunyikan dari daftar tujuan');
  const resTerkunci = simpanBalasanKeCatatan({
    teks: 'Tidak boleh masuk',
    mode: 'tempel',
    noteId: noteBaru.id,
    namaKarakter: 'Hara',
  });
  assert.equal(resTerkunci.ok, false, 'menolak menempel ke catatan terkunci');
  noteBaru.locked = false;
});

/* 5. Paritas 100% kamus i18n EN & JA */
await uji('Paritas 100% kamus EN & JA untuk seluruh kunci tr() pada docs/asisten/*.js', () => {
  const files = fs.readdirSync('docs/asisten').filter(f => f.endsWith('.js')).map(f => 'docs/asisten/' + f);
  const re = /\btr\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
  const missEn = [];
  const missJa = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = re.exec(src)) !== null) {
      const k = m[2].replace(/\\'/g, "'").replace(/\\"/g, '"');
      if (!(k in EN)) missEn.push(k);
      if (!(k in JA)) missJa.push(k);
    }
  }
  assert.deepEqual(missEn, [], `Kunci hilang di EN: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `Kunci hilang di JA: ${missJa.join(', ')}`);
});

pilihKarakter('hara');
console.log(`\n✓ Semua ${lulus} uji Fase 6 Prioritas 3 (6.9–6.10) lulus!`);
