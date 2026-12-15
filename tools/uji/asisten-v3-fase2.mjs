/* Uji otomatis AI Hara v3 — Fase 2 (Deep Character Runtime Engine):
   1. 14 komponen kanon personaV3 di Maou Sylvaine & tidak bocor ke karakter kustom baru.
   2. Dynamic Persona Compiler 2-lapis ramah KV-cache (system[0] identik lintas mode/emosi/pembicara).
   3. Auto-Mode Switcher deterministik (character | professional | voice | fun).
   4. 8-State Emotional Engine + guard sangat_nyaman khusus owner + 8 sprite slot fallback ke 6 lama.
   5. Anti-Repetition Memory terisolasi per karakter + kompartemen ('ordinary' vs 'owner').
   6. Expression Line Parser, Normalizer (`*...*` <= 14 kata), Stripper (pro/voice/TTS), & anti-XSS Markdown.
   7. Natural Conversation Policy (anti-CS, anti-pertanyaan ganda curhat, jujur identitas AI).
   8. Perbaikan filter contoh dialog bawaan (`ex-`) + filter `sasaran` owner/ordinary.
   9. UI Studio Pro (grid 8 emosi + chip Mode/Emosi) & layar chat tetap 100% netral. */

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

const {
  karakterAktif, pilihKarakter, buatKarakter, simpanKarakter, hapusKarakter,
  susunSystemPrompt, resetCacheKarakter,
} = await import(`../../docs/asisten/karakter.js?v=${V}`);

const {
  KOMPONEN_PERSONA_14, EMOSI_8_META, PETA_EMOSI_KE_LAMA,
  deteksiModeRespons, tentukanEmosiKarakter, uraiBarisEkspresi, stripBarisEkspresi,
  normalisasiBalasanMode, terapkanGuardNatural, deteksiTanyaIdentitasAi,
  ambilRiwayatEkspresi, catatEkspresiDanInterjeksi, resetAntiRepetisi,
} = await import(`../../docs/asisten/persona-runtime.js?v=${V}`);

const {
  EKSPRESI_META, ambilSpriteEkspresi, hitungJumlahSprite, hitungJumlahSpriteEmosi,
} = await import(`../../docs/asisten/ekspresi.js?v=${V}`);

const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js?v=${V}`);
const { renderMarkdownAsisten } = await import(`../../docs/asisten/markdown.js?v=${V}`);
const { bersihkanTeksUntukTts } = await import(`../../docs/asisten/suara.js?v=${V}`);
const { prosesPesanInstan, cariContohDialogCocok } = await import(`../../docs/asisten/otak-instan.js?v=${V}`);
const { inspeksiPromptPenuh } = await import(`../../docs/asisten/inspektor.js?v=${V}`);
const { renderCharacterStudio } = await import(`../../docs/asisten/karakter-layar.js?v=${V}`);
const { renderAsisten } = await import(`../../docs/asisten/layar.js?v=${V}`);

let lulus = 0;
let gagal = 0;

async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  OK  ${nama}`);
    lulus++;
  } catch (e) {
    console.error(`  FAIL ${nama}:`, e);
    gagal++;
  }
}

function bersih() {
  localStorage.clear();
  resetCacheKarakter();
  resetAntiRepetisi();
}

console.log('Uji AI Hara v3 — Fase 2 (Deep Character Runtime Engine)');

await uji('1. 14 komponen kanon personaV3 di Maou & tidak bocor ke karakter kustom', () => {
  bersih();
  const maou = karakterAktif();
  assert.equal(maou.id, 'maou-sylvaine');
  assert.ok(maou.personaV3 && maou.personaV3.pakaiBarisEkspresi === true);
  assert.equal(KOMPONEN_PERSONA_14.length, 14);
  for (const k of KOMPONEN_PERSONA_14) {
    assert.ok(typeof maou.personaV3[k] === 'string' && maou.personaV3[k].length > 20, `Komponen ${k} wajib terisi`);
  }

  /* Karakter kustom baru tidak mewarisi personaV3 Maou */
  const kustom = buatKarakter({ nama: 'Kaito' });
  assert.equal(kustom.personaV3, null);
  hapusKarakter(kustom.id);
});

await uji('2. Dynamic Persona Compiler 2-lapis ramah KV-cache & perbaikan filter ex-', () => {
  bersih();
  const maou = pilihKarakter('maou-sylvaine');

  /* Prefix system[0] HARUS identik lintas mode, emosi, pembicara, dan riwayat anti-repetisi */
  const c1 = rakitKonteksOptimal({
    karakter: maou,
    pesanTerbaru: 'Aku capek banget hari ini',
    pembicara: 'ordinary',
    modePrompt: 'padat',
    sertakanRag: false,
  });
  catatEkspresiDanInterjeksi(maou.id, 'owner', { ekspresi: 'ekspresi uji privat', interjeksi: 'ekhem' });
  const c2 = rakitKonteksOptimal({
    karakter: maou,
    pesanTerbaru: 'Tolong jelaskan bug algoritma SQL ini',
    pembicara: 'owner',
    modePrompt: 'padat',
    sertakanRag: false,
  });
  assert.equal(c1.pesan[0].content, c2.pesan[0].content, 'Layer 1 system[0] wajib identik (KV-cache prefix reuse)');

  /* Bahkan ketika RAG aktif, prefix persona tetap sama persis */
  const cRag = rakitKonteksOptimal({
    karakter: maou,
    pesanTerbaru: 'Tolong jelaskan bug algoritma SQL ini',
    pembicara: 'owner',
    modePrompt: 'padat',
    sertakanRag: true,
  });
  assert.ok(cRag.pesan[0].content.startsWith(c1.pesan[0].content), 'Prefix statis Layer 1 tetap utuh meski RAG aktif');

  /* Layer 2 dinamis berada di dekat akhir sebelum pesan user terbaru */
  const rtOrd = c1.pesan.find(m => m.role === 'system' && m.content.startsWith('[Runtime Karakter:'));
  const rtOwn = c2.pesan.find(m => m.role === 'system' && m.content.startsWith('[Runtime Karakter:'));
  assert.ok(rtOrd && rtOwn);
  assert.ok(!rtOrd.content.includes('Catatan relasi privat'), 'ownerPersona tidak boleh bocor ke ordinary');
  assert.ok(rtOwn.content.includes('Catatan relasi privat'), 'ownerPersona aktif saat pembicara owner');
  assert.ok(rtOrd.content.includes('mode=character') && rtOrd.content.includes('emosi=sedih'));
  assert.ok(rtOwn.content.includes('mode=professional'));

  /* Contoh dialog bawaan (id ex-...) ikut masuk di mode padat */
  const sysPadat = susunSystemPrompt(maou, { padat: true });
  assert.ok(sysPadat.includes('Contoh gaya:') && sysPadat.includes('tarik napas'), 'Contoh bawaan Maou tidak boleh terfilter ex-');

  /* Filter sasaran owner/ordinary pada bank contoh dialog */
  const karSas = buatKarakter({
    nama: 'DualBot',
    contohDialog: [
      { id: 'ex-o', user: 'Kangen nih', asisten: 'Rahasia owner saja', sasaran: 'owner' },
      { id: 'ex-u', user: 'Halo teman', asisten: 'Halo umum', sasaran: 'ordinary' },
    ],
  });
  assert.equal(cariContohDialogCocok('Kangen nih', karSas, { pembicara: 'ordinary' }), null);
  assert.equal(cariContohDialogCocok('Kangen nih', karSas, { pembicara: 'owner' })?.asisten, 'Rahasia owner saja');
  assert.ok(!susunSystemPrompt(karSas, { padat: true, pembicara: 'ordinary' }).includes('Rahasia owner saja'));
  assert.ok(susunSystemPrompt(karSas, { padat: true, pembicara: 'owner' }).includes('Rahasia owner saja'));
  hapusKarakter(karSas.id);
});

await uji('3. Auto-Mode Switcher (character | professional | voice | fun)', () => {
  assert.equal(deteksiModeRespons({ pesan: 'Aku lagi lelah hari ini' }), 'character');
  assert.equal(deteksiModeRespons({ pesan: 'Tolong jelaskan bug SQL dan optimasi query' }), 'professional');
  assert.equal(deteksiModeRespons({ pesan: 'Ringkas catatan ini', catatanKonteks: { judul: 'Rencana' } }), 'professional');
  assert.equal(deteksiModeRespons({ pesan: 'Halo Maou', modeVoice: true }), 'voice');
  assert.equal(deteksiModeRespons({ pesan: 'Bacakan cerita pendek tentang bulan' }), 'voice');
  assert.equal(deteksiModeRespons({ pesan: 'Kasih pantun lucu atau tebak-tebakan dong' }), 'fun');
  assert.equal(deteksiModeRespons({ pesan: 'Halo', modeOverride: 'professional' }), 'professional');
});

await uji('4. 8-State Emotional Engine & 8 slot sprite fallback ke 6 slot lama', () => {
  bersih();
  assert.equal(Object.keys(EKSPRESI_META).length, 6, '6 badge aktivitas lama tetap kompatibel');
  assert.equal(Object.keys(EMOSI_8_META).length, 8, '8 state emosi v3 wajib lengkap');

  assert.equal(tentukanEmosiKarakter({ pesan: 'Makasih banyak, aku lulus!' }).id, 'bahagia');
  assert.equal(tentukanEmosiKarakter({ pesan: 'Matamu indah sekali hari ini' }).id, 'malu');
  assert.equal(tentukanEmosiKarakter({ pesan: 'Aku sedih dan capek banget' }).id, 'sedih');
  assert.equal(tentukanEmosiKarakter({ pesan: 'Bodoh kamu, berhenti ganggu!' }).id, 'marah_tenang');
  assert.equal(tentukanEmosiKarakter({ pesan: 'Aku gugup dan takut gagal besok' }).id, 'gugup');
  assert.equal(tentukanEmosiKarakter({ pesan: 'Kenapa hujan turun di sore hari?' }).id, 'penasaran');
  assert.equal(tentukanEmosiKarakter({ pesan: 'Duduk diam temani sebentar', pembicara: 'ordinary' }).id, 'nyaman');
  assert.equal(tentukanEmosiKarakter({ pesan: 'Duduk diam temani sebentar', pembicara: 'owner' }).id, 'sangat_nyaman');

  /* Fallback otomatis 8 sprite -> 6 sprite lama -> avatar utama */
  const k = buatKarakter({ nama: 'SpriteBot' });
  simpanKarakter(k.id, {
    avatar: {
      jenis: 'gambar',
      dataUrl: 'idb-avatar:av_utama',
      ekspresiSprites: {
        senang: 'idb-avatar:av_lama_senang',
        larut: 'idb-avatar:av_lama_larut',
        bahagia: 'idb-avatar:av_v3_bahagia',
      },
    },
  });
  const segar = karakterAktif();
  assert.equal(hitungJumlahSprite(segar), 2, 'Hitung 6 sprite lama tetap akurat');
  assert.equal(hitungJumlahSpriteEmosi(segar), 1, 'Hitung 8 sprite emosi v3 akurat');
  assert.equal(ambilSpriteEkspresi(segar, 'bahagia'), 'idb-avatar:av_v3_bahagia', 'Sprite v3 diprioritaskan');
  assert.equal(ambilSpriteEkspresi(segar, 'malu'), 'idb-avatar:av_lama_senang', 'Fallback ke slot lama senang');
  assert.equal(ambilSpriteEkspresi(segar, 'sedih'), 'idb-avatar:av_lama_larut', 'Fallback ke slot lama larut');
  assert.equal(PETA_EMOSI_KE_LAMA.penasaran, 'berpikir');
  assert.equal(ambilSpriteEkspresi(segar, 'penasaran'), 'idb-avatar:av_utama', 'Fallback akhir ke avatar utama');
  hapusKarakter(k.id);
});

await uji('5. Anti-Repetition Memory terisolasi per kompartemen & merotasi ekspresi/interjeksi', () => {
  bersih();
  const maou = karakterAktif();

  const r1 = normalisasiBalasanMode('Ahh.. senang mendengarnya.', {
    karakter: maou, mode: 'character', emosi: 'bahagia', pembicara: 'ordinary',
  });
  const r2 = normalisasiBalasanMode('Ahh.. aku juga ikut tenang.', {
    karakter: maou, mode: 'character', emosi: 'bahagia', pembicara: 'ordinary',
  });
  const p1 = uraiBarisEkspresi(r1.teks);
  const p2 = uraiBarisEkspresi(r2.teks);
  assert.ok(p1.ekspresi && p2.ekspresi);
  assert.notEqual(p1.ekspresi, p2.ekspresi, 'Ekspresi tidak boleh berulang berturut-turut');
  assert.ok(!/^ahh\.\./i.test(p2.dialog), 'Interjeksi pembuka yang sama wajib ditanggalkan');

  /* Isolasi kompartemen: riwayat Owner tidak terlihat oleh Ordinary */
  catatEkspresiDanInterjeksi(maou.id, 'owner', { ekspresi: 'rahasia owner ekspresi', interjeksi: 'ekhem' });
  const riwOrd = ambilRiwayatEkspresi(maou.id, 'ordinary');
  const riwOwn = ambilRiwayatEkspresi(maou.id, 'owner');
  assert.ok(!riwOrd.ekspresi.includes('rahasia owner ekspresi'));
  assert.ok(riwOwn.ekspresi.includes('rahasia owner ekspresi'));
});

await uji('6. Expression Line Parser, Normalizer, Stripper (pro/voice/TTS), & XSS Markdown', () => {
  bersih();
  const maou = karakterAktif();

  /* Format Discord mentah dinormalkan ke format bersih `*...*` dan <= 14 kata */
  const rawDiscord = '-# _*"memiringkan kepala perlahan sambil menatap halaman buku yang terbuka sangat lebar di atas meja kayu tua"*_\nUhm.. jadi begitu maksudnya.';
  const normChar = normalisasiBalasanMode(rawDiscord, {
    karakter: maou, mode: 'character', emosi: 'penasaran', pembicara: 'ordinary', catatRiwayat: false,
  });
  assert.ok(!normChar.teks.includes('-#'), 'Sintaks Discord mentah wajib hilang');
  const uChar = uraiBarisEkspresi(normChar.teks);
  assert.ok(uChar.ekspresi.split(/\s+/).length <= 14, 'Baris ekspresi dipangkas <= 14 kata');
  assert.equal(uChar.dialog, 'Uhm.. jadi begitu maksudnya.');

  /* Professional & Voice wajib strip baris ekspresi */
  const normPro = normalisasiBalasanMode(normChar.teks, {
    karakter: maou, mode: 'professional', pembicara: 'ordinary', catatRiwayat: false,
  });
  assert.equal(normPro.ekspresi, '');
  assert.ok(!normPro.teks.includes('*') && normPro.teks.includes('jadi begitu maksudnya'));

  const normVoice = normalisasiBalasanMode(normChar.teks, {
    karakter: maou, mode: 'voice', pembicara: 'ordinary', catatRiwayat: false,
  });
  assert.equal(normVoice.ekspresi, '');
  assert.ok(!normVoice.teks.includes('*'));

  /* TTS strip otomatis kedua format ekspresi */
  assert.equal(bersihkanTeksUntukTts('*tersenyum kecil lembut*\nHalo, selamat pagi.'), 'Halo, selamat pagi.');
  assert.equal(bersihkanTeksUntukTts(rawDiscord), 'Uhm.. jadi begitu maksudnya.');

  /* Balasan aksi tool tidak dipaksa menyisipkan baris ekspresi */
  const normTool = normalisasiBalasanMode('Catatan berhasil dibuat.', {
    karakter: maou, mode: 'character', adaTool: true, pembicara: 'ordinary', catatRiwayat: false,
  });
  assert.equal(normTool.teks, 'Catatan berhasil dibuat.');

  /* Render Markdown: `.as-expr-line` terpisah dari dialog + aman dari XSS */
  const html = renderMarkdownAsisten('*memiringkan kepala dengan <script>alert(1)</script>*\nHalo dunia.');
  assert.ok(html.includes('<p class="as-expr-line"><em>'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.equal(stripBarisEkspresi('*tersenyum pelan*\nDialog bersih.'), 'Dialog bersih.');
});

await uji('7. Natural Conversation Policy & kejujuran identitas AI offline', async () => {
  bersih();
  const maou = karakterAktif();

  assert.equal(deteksiTanyaIdentitasAi('Apakah kamu AI atau elf asli?'), true);
  const rAi = await prosesPesanInstan('Apakah kamu AI atau manusia asli?', { karakter: maou, pembicara: 'ordinary' });
  assert.ok(rAi.teks.toLowerCase().includes('ai') && rAi.teks.toLowerCase().includes('bukan manusia'));

  /* Guard anti-CS & curhat anti-pertanyaan ganda */
  const antiCs = terapkanGuardNatural('Dengan hormat, ini jawabannya. Semoga membantu! Ada lagi yang bisa saya bantu?', {
    karakter: maou, mode: 'character', pesanUser: 'Jelaskan ini',
  });
  assert.ok(!/Dengan hormat|Ada lagi yang bisa saya bantu/i.test(antiCs));

  const antiDobel = terapkanGuardNatural('Aku dengar itu berat. Mau istirahat sebentar? Atau mau langsung kita kerjakan?', {
    karakter: maou, mode: 'character', pesanUser: 'Aku capek banget hari ini',
  });
  assert.equal((antiDobel.match(/\?/g) || []).length, 1, 'Curhat awal memangkas pertanyaan ganda yang memaksa');
});

await uji('8. UI Studio Pro (8 slot emosi + chip Mode/Emosi) & Chat utama tetap 100% netral', () => {
  bersih();
  const wrap = document.getElementById('wrap');

  /* Chat utama tetap 100% netral (tanpa label Mode/Emosi/Owner/Tamu/gembok) */
  wrap.innerHTML = renderAsisten();
  const htmlChat = wrap.innerHTML;
  assert.ok(!/Mode Owner|Mode Tamu|Sangat Nyaman|mode=character|emosi=/i.test(htmlChat));
  assert.ok(!htmlChat.includes('🔒'));

  /* Studio Pro menampilkan grid 8 slot emosi v3 & chip inspektor Mode/Emosi */
  wrap.innerHTML = renderCharacterStudio();
  assert.ok(wrap.innerHTML.includes('0/8'), 'Counter 8 slot emosi v3 tampil di Studio Pro');
  assert.ok(wrap.querySelector('[data-cs="sprite-unggah"][data-expr="marah_tenang"]'));
  assert.ok(wrap.querySelector('[data-cs="sprite-unggah"][data-expr="sangat_nyaman"]'));

  const insp = inspeksiPromptPenuh(karakterAktif(), { pesanUji: 'Tolong analisa error SQL ini' });
  assert.equal(insp.dipicu.modeAktif, 'professional');
  assert.ok(insp.pesan.some(p => p.label === 'Runtime Mode & 8-State Emosi (v3)'));
});

console.log(`\nSelesai: ${lulus} lulus, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
