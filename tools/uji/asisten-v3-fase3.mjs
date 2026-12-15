/* Uji otomatis AI Hara v3 — Fase 3 (Typo-Resilient Context, Fuzzy Lorebook, & Auto-Mirror Bahasa/Dialek):
   1. Fuzzy Lorebook Matcher: huruf berulang, tanda baca bising, jarak Damerau-Levenshtein,
      anti false-positive pada kata pendek (<=3 huruf), serta dukungan AND/NOT fuzzy.
   2. Typo & Messy-Context Resilience: ekspansi singkatan gaul Indonesia untuk pencocokan internal,
      pesan terpotong lintas giliran ("yg itu", "terus?"), & code-switching tanpa mengoreksi ejaan.
   3. Dynamic Language & Dialect Mirroring: ID, EN, JA, mixed, formal/santai, fallback simbol-saja,
      8 dialek daerah Nusantara (jawa, sunda, betawi, banjar, minang, bali, makassar, melayu).
   4. Guard aman untuk model lokal kecil (GGUF/padat) agar tidak mengarang kosakata dialek langka.
   5. Cermin bahasa ikut diterapkan pada baris ekspresi pertama (`*...*`) di EN/JA/ID.
   6. Layer 1 system[0] KV-cache tetap identik byte-per-byte lintas bahasa, dialek, dan typo.
   7. Chip Bahasa/Dialek di Inspektor Studio Pro & layar chat utama tetap 100% netral. */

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
  karakterAktif, resetCacheKarakter,
} = await import(`../../docs/asisten/karakter.js?v=${V}`);

const {
  normalisasiTeksCari, deteksiTeksBerantakan, adalahPesanTerpotong,
  perkayaKueriLintasGiliran, jarakEditDamerau, cocokKataKunciFuzzy,
  deteksiBahasaDanDialek, susunInstruksiCerminBahasa,
} = await import(`../../docs/asisten/bahasa-cermin.js?v=${V}`);

const {
  tambahLorebook, picuLorebook, resetCacheLatihan,
} = await import(`../../docs/asisten/latihan.js?v=${V}`);

const {
  normalisasiBalasanMode, tentukanEmosiKarakter, resetAntiRepetisi, uraiBarisEkspresi,
} = await import(`../../docs/asisten/persona-runtime.js?v=${V}`);

const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js?v=${V}`);
const { cariContohDialogCocok } = await import(`../../docs/asisten/otak-instan.js?v=${V}`);
const { inspeksiPromptPenuh } = await import(`../../docs/asisten/inspektor.js?v=${V}`);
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
  resetCacheLatihan();
  resetAntiRepetisi();
}

console.log('Uji AI Hara v3 — Fase 3 (Fuzzy Lorebook, Typo Resilience, & Auto-Mirror Bahasa/Dialek)');

await uji('1. Fuzzy Lorebook: huruf berulang, tanda baca, typo edit-distance, anti false-positive, AND/NOT', () => {
  bersih();
  const maou = karakterAktif();

  assert.equal(jarakEditDamerau('sylvaine', 'sylviain'), 2);
  assert.equal(cocokKataKunciFuzzy('sylvaine', 'SYLVAAAINEEE!!!').cocok, true);
  assert.equal(cocokKataKunciFuzzy('sylvaine', 'SYLVAAAINEEE!!!').mode, 'fuzzy');
  assert.equal(cocokKataKunciFuzzy('sylvaine', 'klan sylvaine itu tenang').mode, 'exact');
  assert.equal(cocokKataKunciFuzzy('elf', 'eli suka buku').cocok, false, 'Kata pendek <=3 huruf wajib eksak');
  assert.equal(cocokKataKunciFuzzy('coming of age', 'upacara coming of ag tadi').cocok, true);

  tambahLorebook(maou.id, {
    judul: 'Clan Sylvaine',
    kategori: 'tempat',
    kataKunci: ['sylvaine'],
    kataKunciSekunder: ['hutan'],
    modeSekunder: 'and',
    isi: 'Klan elf hutan yang hidup terpencil.',
    prioritas: 80,
  });
  tambahLorebook(maou.id, {
    judul: 'Telinga Sensitif',
    kategori: 'istilah',
    kataKunci: ['telinga'],
    kataKunciSekunder: ['palsu'],
    modeSekunder: 'not',
    isi: 'Panjang sekitar 8 cm dengan anting perak.',
    prioritas: 60,
  });

  const exactHit = picuLorebook(maou.id, 'ceritain sylvaine di hutan', { batas: 5 });
  assert.equal(exactHit.length, 1);
  assert.equal(exactHit[0].alasanPicu, 'keyword');

  const fuzzyHit = picuLorebook(maou.id, 'gimana sylvaaaineee!! di hutaan?', { batas: 5 });
  assert.equal(fuzzyHit.length, 1);
  assert.equal(fuzzyHit[0].judul, 'Clan Sylvaine');
  assert.equal(fuzzyHit[0].alasanPicu, 'fuzzy');

  const notBlocked = picuLorebook(maou.id, 'telingaa palsuu itu', { batas: 5 });
  assert.equal(notBlocked.length, 0, 'Guard NOT fuzzy wajib memblokir entri');

  const notAllowed = picuLorebook(maou.id, 'telingaa perak?', { batas: 5 });
  assert.ok(notAllowed.some(x => x.judul === 'Telinga Sensitif'), 'Guard NOT fuzzy wajib tetap meloloskan entri yang cocok');
});

await uji('2. Typo & Messy-Context Resilience: singkatan, contoh dialog, emosi, & fragmen lintas giliran', () => {
  bersih();
  const maou = karakterAktif();

  assert.equal(normalisasiTeksCari('sy lg cpek bgt hr ini!!'), 'aku lagi capek banget hari ini');
  assert.equal(deteksiTeksBerantakan('yg itu gmn?').adaTypoAtauSingkatan, true);
  assert.equal(adalahPesanTerpotong('yg itu'), true);
  assert.equal(adalahPesanTerpotong('terus?'), true);
  assert.equal(adalahPesanTerpotong('Tolong jelaskan arsitektur sistem ini secara lengkap'), false);

  /* Cocokkan contoh dialog & emosi walau banyak singkatan */
  const c = cariContohDialogCocok('aku lg cpek bgt hr ini', maou, { pembicara: 'ordinary' });
  assert.ok(c && c.asisten.includes('tarik napas'));
  assert.equal(tentukanEmosiKarakter({ pesan: 'cpek bgt hr ini' }).id, 'sedih');

  /* Fragmen lintas giliran memperkaya kueri pencarian Lorebook/Memori tanpa mengubah pesan user */
  tambahLorebook(maou.id, {
    judul: 'Ghost of Sylvaine',
    kategori: 'istilah',
    kataKunci: ['ghost', 'upacara'],
    isi: 'Julukan Maou setelah membeku saat usia 60 tahun.',
  });
  const riw = [
    { peran: 'user', teks: 'ceritain soal upacara sylvaaaine dong' },
    { peran: 'assistant', teks: 'Itu kenangan yang cukup sunyi.' },
  ];
  const diperkaya = perkayaKueriLintasGiliran('terus?', riw);
  assert.ok(diperkaya.includes('sylvaaaine'));

  const ctx = rakitKonteksOptimal({
    karakter: maou,
    riwayatPesan: riw,
    pesanTerbaru: 'terus?',
    pembicara: 'ordinary',
    sertakanRag: false,
  });
  assert.equal(ctx.dipicu.kueriDiperkaya, true);
  assert.ok(ctx.dipicu.lorebook.some(l => l.judul === 'Ghost of Sylvaine'), 'Fragmen "terus?" wajib tetap memicu Lorebook giliran sebelumnya');
  assert.equal(ctx.pesan[ctx.pesan.length - 1].content, 'terus?', 'Teks pesan asli user tidak boleh dimodifikasi');
});

await uji('3. Dynamic Language & Dialect Mirroring (ID/EN/JA/Mixed/Register/8 Dialek Nusantara)', () => {
  assert.equal(deteksiBahasaDanDialek('Selamat pagi, bagaimana kabarmu hari ini?').bahasa, 'id');
  assert.equal(deteksiBahasaDanDialek('Mohon bantuannya untuk menyusun laporan ini, terima kasih sebelumnya.').register, 'formal');
  assert.equal(deteksiBahasaDanDialek('Can you please explain how this works?').bahasa, 'en');
  assert.equal(deteksiBahasaDanDialek('今日はとても疲れました。少し話せますか？').bahasa, 'ja');

  const mix = deteksiBahasaDanDialek('Aku lagi really tired today banget sih');
  assert.equal(mix.bahasa, 'mixed');
  assert.equal(mix.codeSwitch, true);

  /* Simbol saja mewarisi bahasa giliran user sebelumnya */
  const waris = deteksiBahasaDanDialek('...', [{ peran: 'user', teks: 'Good morning, how are you today?' }]);
  assert.equal(waris.bahasaDominan, 'en');

  /* Dialek daerah Nusantara */
  assert.equal(deteksiBahasaDanDialek('Piye kabare rek, ora opo-opo to?').dialek, 'jawa');
  assert.equal(deteksiBahasaDanDialek('Kumaha atuh kabarna, teu kunanaon?').dialek, 'sunda');
  assert.equal(deteksiBahasaDanDialek('Gue kagak ngerti apaan sih ini').dialek, 'betawi');
  assert.equal(deteksiBahasaDanDialek('Kayapa kabar pian, ulun handak bulik banar').dialek, 'banjar');
  assert.equal(deteksiBahasaDanDialek('Baa kaba kini, indak ado masalah bana').dialek, 'minang');
  assert.equal(deteksiBahasaDanDialek('Kenken kabare, tiang sing ngerti napi').dialek, 'bali');
  assert.equal(deteksiBahasaDanDialek('Kodong capek ji mami ini').dialek, 'makassar');
  assert.equal(deteksiBahasaDanDialek('Takde apa awak, macam mana sekarang?').dialek, 'melayu');

  /* Tidak ada false-positive dialek pada kalimat Indonesia netral */
  assert.equal(deteksiBahasaDanDialek('Kita pergi ke kantor pagi ini bersama teman').dialek, '');
});

await uji('4. Guard aman model lokal kecil (GGUF) vs model besar + cermin baris ekspresi EN/JA', () => {
  bersih();
  const maou = karakterAktif();

  const infoJawa = deteksiBahasaDanDialek('Piye kabare, ora opo-opo?');
  const instrLokal = susunInstruksiCerminBahasa(infoJawa, { modelLokalKecil: true, pakaiBarisEkspresi: true });
  const instrCloud = susunInstruksiCerminBahasa(infoJawa, { modelLokalKecil: false, pakaiBarisEkspresi: true });
  assert.ok(instrLokal.includes('model lokal ringan') && instrLokal.includes('JANGAN mengarang kosakata Jawa'));
  assert.ok(!instrCloud.includes('model lokal ringan') && instrCloud.includes('nuansa dialek Jawa'));

  /* Cermin bahasa baris ekspresi pertama pada EN & JA */
  const normEn = normalisasiBalasanMode('Yes, I hear you clearly.', {
    karakter: maou, mode: 'character', emosi: 'nyaman', pesanUser: 'Hey, are you listening today?', pembicara: 'ordinary', catatRiwayat: false,
  });
  const normJa = normalisasiBalasanMode('うん、聞こえているよ。', {
    karakter: maou, mode: 'character', emosi: 'nyaman', pesanUser: 'ねえ、今日は聞こえていますか？', pembicara: 'ordinary', catatRiwayat: false,
  });
  assert.ok(/^[a-z ,.'-]+$/i.test(uraiBarisEkspresi(normEn.teks).ekspresi), 'Baris ekspresi EN wajib berbahasa Inggris');
  assert.ok(/[\u3040-\u30ff\u4e00-\u9faf]/.test(uraiBarisEkspresi(normJa.teks).ekspresi), 'Baris ekspresi JA wajib berbahasa Jepang');
});

await uji('5. Layer 1 KV-cache tetap identik lintas bahasa/dialek/typo & chat utama tetap netral', () => {
  bersih();
  const maou = karakterAktif();

  const cId = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'Selamat pagi', modePrompt: 'padat', sertakanRag: false });
  const cEn = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'Good morning, how are you?', modePrompt: 'padat', sertakanRag: false });
  const cJa = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'おはようございます、元気ですか？', modePrompt: 'padat', sertakanRag: false });
  const cBjr = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'Kayapa pian hari ini, ulun kada tahu', modePrompt: 'padat', sertakanRag: false });

  assert.equal(cId.pesan[0].content, cEn.pesan[0].content, 'Prefix system[0] ID == EN');
  assert.equal(cId.pesan[0].content, cJa.pesan[0].content, 'Prefix system[0] ID == JA');
  assert.equal(cId.pesan[0].content, cBjr.pesan[0].content, 'Prefix system[0] ID == Banjar');

  /* Pastikan instruksi cermin bahasa hanya ada di Layer 2 menjelang akhir */
  assert.ok(cEn.pesan.slice(1, -1).some(m => m.content.includes('English')));
  assert.ok(cBjr.pesan.slice(1, -1).some(m => m.content.includes('Banjar') && m.content.includes('model lokal ringan')));

  /* Inspektor Studio melaporkan bahasa & dialek */
  const insp = inspeksiPromptPenuh(maou, { pesanUji: 'Piye kabare, ora opo-opo?' });
  assert.equal(insp.dipicu.dialekTerdeteksi, 'jawa');
  assert.equal(insp.dipicu.bahasaDominan, 'id');

  /* Layar chat utama tetap 100% netral tanpa label dialek/bahasa/mode/gembok */
  const wrap = document.getElementById('wrap');
  wrap.innerHTML = renderAsisten();
  assert.ok(!/Dialek:|bahasaTerdeteksi|model lokal ringan|Mode Owner|Mode Tamu/i.test(wrap.innerHTML));
  assert.ok(!wrap.innerHTML.includes('🔒'));
});

console.log(`\nSelesai: ${lulus} lulus, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
