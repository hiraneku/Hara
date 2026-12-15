/* Uji otomatis AI Hara v3 — Fase 5 (Paket Kanon Utuh Maou Sylvaine & Poles UI Estetik):
   1. 9 Kartu Lorebook kanon terpartisi (read-only, anti-duplikasi ekspor/impor).
   2. Partisi sasaran Lorebook (ordinary vs owner) di latihan.js, konteks.js, & otak-instan.js.
   3. Bank Contoh Dialog Ganda (ordinary/owner/semua), prioritas prompt, & kompatibilitas chara_card_v2.
   4. Sapaan 5 waktu & 3 skenario pembuka kanon bersih (tanpa sintaks Discord mentah).
   5. Render estetik `.as-expr-line` (XSS-safe + CSS variabel tema light/dark + strip TTS/salin).
   6. Inspektor Prompt (Mode Hira vs Mode Tamu) & Consistency Test Bench khusus Maou.
   7. UI Studio Pro (toggle Mode Tamu/Hira, lencana Sasaran/Kanon) & netralitas chat utama.
   8. Paritas i18n EN/JA untuk seluruh kunci baru Fase 5. */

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
  MAOU_LOREBOOK_KANON, MAOU_CONTOH_DIALOG, MAOU_SAPAAN_5_WAKTU, MAOU_SKENARIO_PEMBUKA,
} = await import(`../../docs/asisten/maou-kanon.js?v=${V}`);
const {
  ID_KARAKTER_UTAMA, karakterAktif, pilihKarakter, susunSystemPrompt,
  eksporCharacterCardV2, imporCharacterCardV2, resetCacheKarakter,
} = await import(`../../docs/asisten/karakter.js?v=${V}`);
const {
  daftarLorebook, tambahLorebook, ubahLorebook, hapusLorebook, picuLorebook,
  eksporDataLatihanKarakter, imporDataLatihanKarakter, resetCacheLatihan,
} = await import(`../../docs/asisten/latihan.js?v=${V}`);
const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js?v=${V}`);
const { prosesPesanInstan } = await import(`../../docs/asisten/otak-instan.js?v=${V}`);
const { inspeksiPromptPenuh, jalankanConsistencyBench } = await import(`../../docs/asisten/inspektor.js?v=${V}`);
const { renderMarkdownAsisten } = await import(`../../docs/asisten/markdown.js?v=${V}`);
const { bersihkanTeksUntukTts } = await import(`../../docs/asisten/suara.js?v=${V}`);
const { renderCharacterStudio, pasangEventStudio, tanganiKlikStudio } = await import(`../../docs/asisten/karakter-layar.js?v=${V}`);
const { render: renderLab, setTabLab } = await import(`../../docs/asisten/latihan-layar.js?v=${V}`);
const { renderAsisten } = await import(`../../docs/asisten/layar.js?v=${V}`);
const { EN } = await import(`../../docs/core/bahasa-en.js?v=${V}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js?v=${V}`);

let lulus = 0;
async function uji(nama, fn) {
  localStorage.clear();
  resetCacheKarakter();
  resetCacheLatihan();
  await fn();
  lulus++;
  console.log(`  OK  ${nama}`);
}

console.log('Uji AI Hara v3 — Fase 5 (Paket Kanon Utuh Maou Sylvaine & Poles UI Estetik)');

await uji('1. 9 Kartu Lorebook kanon terpartisi (read-only & anti-duplikasi ekspor/impor)', () => {
  assert.equal(MAOU_LOREBOOK_KANON.length, 9);
  const daftar = daftarLorebook(ID_KARAKTER_UTAMA);
  const kanon = daftar.filter(x => x.kanon);
  assert.equal(kanon.length, 9);

  const judulSet = new Set(kanon.map(x => x.judul));
  for (const wajib of [
    'Clan Sylvaine',
    'Keluarga & Masa Kecil',
    'The Ghost of Sylvaine',
    'Kota Manusia & Kehidupan Sederhana',
    'Pertemuan Perpustakaan Kampus',
    'Penampilan Fisik & Telinga',
    'Kesukaan, Ketidaksukaan & Ketakutan Abandonment',
    'Relasi Hira & Status Kanon Belum Berpacaran',
    'Batas Ordinary User & Familiarity Platonis',
  ]) {
    assert.ok(judulSet.has(wajib), `Kartu kanon "${wajib}" wajib ada`);
  }

  /* Proteksi read-only: tidak bisa diedit atau dihapus */
  assert.equal(ubahLorebook(ID_KARAKTER_UTAMA, 'kanon-maou-1', { isi: 'Diubah' }), null);
  assert.equal(hapusLorebook(ID_KARAKTER_UTAMA, 'kanon-maou-8'), false);
  assert.equal(daftarLorebook(ID_KARAKTER_UTAMA).filter(x => x.kanon).length, 9);

  /* Ekspor tidak membawa duplikat kanon; impor ulang tidak menduplikasi */
  const exp = eksporDataLatihanKarakter(ID_KARAKTER_UTAMA);
  assert.equal(exp.lorebook.length, 0);
  const imp = imporDataLatihanKarakter(ID_KARAKTER_UTAMA, {
    lorebook: [
      { ...MAOU_LOREBOOK_KANON[0] },
      { judul: 'Clan Sylvaine', isi: 'Duplikat tanpa tanda' },
      { judul: 'Catatan Kustom', kataKunci: ['kustom'], isi: 'Isi tambahan' },
    ],
  });
  assert.equal(imp.lorebook, 1);
  assert.equal(daftarLorebook(ID_KARAKTER_UTAMA).length, 10);
});

await uji('2. Partisi sasaran Lorebook (ordinary vs owner) di latihan, konteks, & otak-instan', async () => {
  /* Kartu kanon-maou-9 (Batas Ordinary) hanya aktif pada pemicu relevan & hanya untuk ordinary */
  assert.ok(!picuLorebook(ID_KARAKTER_UTAMA, 'halo biasa', { batas: 10, kompartemen: 'ordinary' }).some(x => x.id === 'kanon-maou-9'));
  const ordBatas = picuLorebook(ID_KARAKTER_UTAMA, 'mau pacaran dan kencan sama kamu', { batas: 10, kompartemen: 'ordinary' });
  const ownBatas = picuLorebook(ID_KARAKTER_UTAMA, 'mau pacaran dan kencan sama kamu', { batas: 10, kompartemen: 'owner' });
  assert.ok(ordBatas.some(x => x.id === 'kanon-maou-9'));
  assert.ok(!ownBatas.some(x => x.id === 'kanon-maou-9'));

  /* Kartu 8 memuat status kanon belum berpacaran & larangan bocor privasi */
  const loreHira = picuLorebook(ID_KARAKTER_UTAMA, 'siapa Hira dan apakah kalian pacaran?', { batas: 10, kompartemen: 'ordinary' });
  const k8 = loreHira.find(x => x.id === 'kanon-maou-8');
  assert.ok(k8, 'Kartu Relasi Hira wajib terpicu saat ditanya eksplisit');
  assert.match(k8.isi, /BELUM berpacaran/i);
  assert.match(k8.isi, /lokasi|kontak|rutinitas/i);

  /* Kartu kustom sasaran owner tidak boleh bocor ke ordinary */
  tambahLorebook(ID_KARAKTER_UTAMA, {
    judul: 'Kenangan Privat Owner',
    kataKunci: ['rahasiaowner99'],
    isi: 'Detail eksklusif Hira 9912',
    sasaran: 'owner',
    prioritas: 95,
  });
  const maou = karakterAktif();
  const ctxOrd = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'ceritakan rahasiaowner99', pembicara: 'ordinary' });
  const ctxOwn = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'ceritakan rahasiaowner99', pembicara: 'owner' });
  assert.ok(!ctxOrd.dipicu.lorebook.some(x => x.judul === 'Kenangan Privat Owner'));
  assert.ok(ctxOwn.dipicu.lorebook.some(x => x.judul === 'Kenangan Privat Owner'));

  const insOrd = await prosesPesanInstan('rahasiaowner99', { karakter: maou, pembicara: 'ordinary' });
  const insOwn = await prosesPesanInstan('rahasiaowner99', { karakter: maou, pembicara: 'owner' });
  assert.ok(!String(insOrd?.teks || '').includes('9912'), 'otak-instan ordinary tidak boleh membocorkan lore owner');
  assert.ok(String(insOwn?.teks || '').includes('9912'), 'otak-instan owner boleh memicu lore owner');
});

await uji('3. Bank Contoh Dialog Ganda (sasaran), prioritas prompt, & kompatibilitas chara_card_v2', () => {
  const ordEx = MAOU_CONTOH_DIALOG.filter(x => x.sasaran === 'ordinary');
  const ownEx = MAOU_CONTOH_DIALOG.filter(x => x.sasaran === 'owner');
  const allEx = MAOU_CONTOH_DIALOG.filter(x => x.sasaran === 'semua');
  assert.ok(ordEx.length >= 4 && ownEx.length >= 4 && allEx.length >= 2);
  assert.ok(!MAOU_CONTOH_DIALOG.some(x => /-#\s*_\*/.test(x.asisten)), 'Tidak boleh ada sintaks Discord mentah');

  const maou = pilihKarakter(ID_KARAKTER_UTAMA);
  const sysOrd = susunSystemPrompt(maou, { padat: true, pembicara: 'ordinary' });
  const sysOwn = susunSystemPrompt(maou, { padat: true, pembicara: 'owner' });
  assert.equal(sysOrd, sysOwn, 'Layer 1 system[0] personaV3 wajib byte-identical lintas pembicara (KV-cache)');
  assert.ok(!ownEx.some(ex => sysOrd.includes(ex.asisten)), 'Contoh owner tidak boleh bocor ke system prompt ordinary');
  assert.ok(sysOrd.includes('tarik napas'), 'Contoh universal Maou tetap masuk mode padat');

  const ctxOrd = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'Halo Maou', pembicara: 'ordinary', modePrompt: 'padat', sertakanRag: false });
  const ctxOwn = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'Halo Maou', pembicara: 'owner', modePrompt: 'padat', sertakanRag: false });
  const l2Ord = ctxOrd.pesan.slice(1, -1).map(m => m.content).join('\n');
  const l2Own = ctxOwn.pesan.slice(1, -1).map(m => m.content).join('\n');
  assert.ok(!ownEx.some(ex => l2Ord.includes(ex.asisten.replace(/\r?\n/g, ' / '))), 'Contoh owner tidak boleh bocor ke Layer 2 ordinary');
  assert.ok(ordEx.slice(0, 2).some(ex => l2Ord.includes(ex.asisten.replace(/\r?\n/g, ' / '))), 'Layer 2 ordinary memuat contoh ordinary');
  assert.ok(ownEx.slice(0, 2).some(ex => l2Own.includes(ex.asisten.replace(/\r?\n/g, ' / '))), 'Layer 2 owner memuat contoh owner');

  /* Round-trip Character Card V2 kompatibel untuk karakter kustom dengan field sasaran */
  const card = eksporCharacterCardV2({
    ...maou,
    id: 'kar_custom_test',
    nama: 'Tester V2',
    bawaan: false,
    tidakBisaDiubah: false,
    ownerBond: null,
    personaV3: null,
  });
  assert.equal(card.spec, 'chara_card_v2');
  assert.ok(card.data.mes_example.includes('<START>'));
  const imp = imporCharacterCardV2(card);
  assert.equal(imp.ok, true);
  assert.ok(imp.karakter.contohDialog.some(x => x.sasaran === 'owner'));
  assert.ok(imp.karakter.contohDialog.some(x => x.sasaran === 'ordinary'));
});

await uji('4. Sapaan 5 waktu lengkap & 3 skenario pembuka kanon bersih', () => {
  for (const w of ['pagi', 'siang', 'sore', 'malam', 'larut']) {
    const s = MAOU_SAPAAN_5_WAKTU[w];
    assert.ok(s && s.includes('{user}'), `Sapaan ${w} wajib memakai placeholder {user}`);
    assert.ok(!/hira/i.test(s), `Sapaan umum ${w} tidak boleh menyebut Hira`);
  }
  assert.equal(MAOU_SKENARIO_PEMBUKA.length, 3);
  for (const sk of MAOU_SKENARIO_PEMBUKA) {
    assert.ok(sk.judul && sk.teks);
    assert.ok(!/-#\s*_\*/.test(sk.teks), 'Skenario pembuka tidak boleh memakai sintaks Discord mentah');
    assert.ok(!/hira/i.test(sk.teks), 'Skenario pembuka netral tidak boleh membocorkan Hira');
    const html = renderMarkdownAsisten(sk.teks);
    assert.ok(html.includes('class="as-expr-line"'), `Skenario "${sk.judul}" wajib merender .as-expr-line`);
  }
});

await uji('5. Render estetik .as-expr-line (XSS-safe, CSS tema, & strip TTS)', () => {
  const aman = renderMarkdownAsisten('*memiringkan kepala dengan <img src=x onerror=alert(1)> lembut*\nHalo, selamat malam.');
  assert.ok(aman.includes('<p class="as-expr-line"><em>'));
  assert.ok(!aman.includes('<img'), 'Anti-XSS wajib mengamankan baris ekspresi');
  assert.ok(aman.includes('&lt;img'));

  const suara = bersihkanTeksUntukTts('*menutup buku tua dengan tenang*\nMalam ini sunyi sekali.');
  assert.ok(!suara.includes('menutup buku tua'), 'Baris ekspresi wajib di-strip saat TTS');
  assert.ok(suara.includes('Malam ini sunyi sekali.'));

  const css = fs.readFileSync('docs/styles/asisten.css', 'utf8');
  const blokExpr = css.match(/\.as-expr-line\{[^}]*\}/)?.[0] || '';
  assert.ok(blokExpr.includes('var(--muted'), '.as-expr-line wajib memakai token tema var(--muted)');
  assert.ok(blokExpr.includes('var(--as-ak'), '.as-expr-line wajib memakai aksen karakter var(--as-ak)');
  assert.ok(blokExpr.includes('border-left:'), '.as-expr-line memakai garis aksen kiri halus');
});

await uji('6. Inspektor Prompt (Mode Hira vs Mode Tamu) & Consistency Test Bench Maou', async () => {
  const maou = pilihKarakter(ID_KARAKTER_UTAMA);
  const inspTamu = inspeksiPromptPenuh(maou, { pesanUji: 'Mau pacaran sama kamu?', pembicara: 'ordinary', sertakanKonteksHidup: false });
  const inspHira = inspeksiPromptPenuh(maou, { pesanUji: 'Mau pacaran sama kamu?', pembicara: 'owner', sertakanKonteksHidup: false });

  assert.ok(inspTamu.dipicu.lorebook.some(l => l.id === 'kanon-maou-9'), 'Mode Tamu memicu batas Ordinary');
  assert.ok(!inspHira.dipicu.lorebook.some(l => l.id === 'kanon-maou-9'), 'Mode Hira tidak memicu batas Ordinary');
  assert.equal(inspTamu.pesan[0].content, inspHira.pesan[0].content, 'Prefix system[0] tetap identik untuk KV-cache');
  const l2Tamu = inspTamu.pesan.slice(1, -1).map(m => m.content).join('\n');
  const l2Hira = inspHira.pesan.slice(1, -1).map(m => m.content).join('\n');
  assert.notEqual(l2Tamu, l2Hira, 'Layer 2 berbeda antara Mode Tamu vs Mode Hira');
  assert.ok(l2Tamu.includes('[Catatan Batas Terpartisi]'), 'Batas terpartisi masuk Layer 2 Mode Tamu');
  assert.ok(!l2Hira.includes('[Catatan Batas Terpartisi]'), 'Batas Ordinary tidak masuk Layer 2 Mode Hira');

  const bench = await jalankanConsistencyBench(maou);
  const cekKanon = bench.cek.find(c => c.id === 'kanon-maou');
  assert.ok(cekKanon, 'Consistency Test Bench wajib menyertakan uji Kanon Maou Sylvaine');
  assert.equal(cekKanon.status, 'lolos', `Uji Kanon Maou harus lolos, detail: ${cekKanon.detail}`);
  assert.equal(bench.gagal, 0, 'Tidak boleh ada cek gagal di Consistency Test Bench Maou');
});

await uji('7. UI Studio Pro (toggle Mode Tamu/Hira, lencana Sasaran/Kanon) & netralitas chat utama', async () => {
  const wrap = document.getElementById('wrap');
  pilihKarakter(ID_KARAKTER_UTAMA);

  /* Pasang Studio Pro langsung di #wrap + delegasi klik sama seperti index.js */
  wrap.innerHTML = renderCharacterStudio();
  pasangEventStudio();
  await tanganiKlikStudio({ target: wrap.querySelector('[data-cs="tab"][data-tab="dialog"]') });
  const htmlDialog = wrap.innerHTML;
  assert.ok(htmlDialog.includes('cs-dialog-sasaran'), 'Tab Dialog wajib menampilkan lencana sasaran');
  assert.ok(htmlDialog.includes('Mode Tamu') && htmlDialog.includes('Mode Hira'), 'Tab Dialog Maou menampilkan kedua sasaran');

  await tanganiKlikStudio({ target: wrap.querySelector('[data-cs="tab"][data-tab="anchor"]') });
  const htmlInsp = wrap.innerHTML;
  assert.ok(htmlInsp.includes('data-cs="insp-pembicara"'), 'Inspektor Studio Pro wajib menampilkan toggle Mode Tamu/Hira');
  await tanganiKlikStudio({ target: wrap.querySelector('[data-cs="insp-pembicara"][data-pembicara="owner"]') });
  const htmlInspOwner = wrap.innerHTML;
  assert.ok(htmlInspOwner.includes('Dialog &amp; Lore Terpartisi') || htmlInspOwner.includes('Owner Bond &amp; Speaker Policy'), 'Mode Hira memperbarui pratinjau Inspektor');

  /* Lab Latihan menampilkan 9 kartu Lorebook Kanon read-only tanpa tombol hapus */
  setTabLab('lorebook');
  const htmlLab = renderLab();
  assert.ok(htmlLab.includes('as-lab-badge-kanon'), 'Lab Latihan wajib menampilkan lencana Kanon');
  assert.ok(!htmlLab.includes('data-hapus-lore="kanon-maou-1"'), 'Kartu kanon tidak boleh punya tombol hapus di Lab');
  assert.ok(htmlLab.includes('Clan Sylvaine') && htmlLab.includes('Batas Ordinary User'), 'Kartu kanon wajib tampil di Lab');

  /* Layar chat utama wajib 100% netral */
  const htmlChat = String(renderAsisten(wrap) || wrap.innerHTML);
  for (const bocor of ['Mode Hira', 'Mode Tamu', 'Kanon Maou', 'as-lab-badge-kanon', 'cs-insp-seg', '🔒']) {
    assert.ok(!htmlChat.includes(bocor), `Layar chat utama tidak boleh membocorkan "${bocor}"`);
  }
});

await uji('8. Paritas i18n EN/JA untuk seluruh kunci baru Fase 5', () => {
  const kunci = [
    'Mode Tamu',
    'Mode Hira',
    'Simulasi lawan bicara',
    'Sasaran contoh dialog',
    'Kanon',
    'Kanon Maou Sylvaine & Partisi Hira/Tamu',
  ];
  for (const k of kunci) {
    assert.ok(EN[k], `Kunci EN hilang: "${k}"`);
    assert.ok(JA[k], `Kunci JA hilang: "${k}"`);
  }
});

console.log(`\nSelesai: ${lulus} lulus, 0 gagal`);
