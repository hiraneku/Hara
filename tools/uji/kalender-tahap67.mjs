/**
 * Uji otomatis Fase B — Roadmap Kalender Tahap 6 & 7:
 *   1. uraiIcsLanjut: RRULE (DAILY/WEEKLY/MONTHLY + UNTIL + EXDATE), TZID/UTC, all-day multi-hari, CATEGORIES, PRIORITY, & entri tak didukung
 *   2. analisisPratinjauIcs + terapkanImporIcs: impor berulang 2x 100% idempoten (0 duplikat!) + mode 'perbarui' eksplisit
 *   3. bangunIcsSelektif: filter per lapisan (tenggat / acara / impor), kategori, & rentang tanggal
 *   4. UI Modal Pratinjau Impor, Modal Ekspor Selektif, Lapisan Impor, Filter Prioritas/Tag, & i18n EN/JA
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/notes/ics.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM(`<!doctype html><html><body><div id="app"></div></body></html>`, { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;

const icsMod = await muat('docs/notes/ics.js');
const { state } = await muat('docs/core/store.js');
const tugasMod = await muat('docs/notes/views/tugas.js');
const { EN: en } = await muat('docs/core/bahasa-en.js');
const { JA: ja } = await muat('docs/core/bahasa-ja.js');

const CONTOH_ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'X-WR-CALNAME:Jadwal Tim Hara',
  'BEGIN:VEVENT',
  'UID:standup-001@team.example',
  'DTSTART;TZID=Asia/Jakarta:20261214T090000',
  'DTEND;TZID=Asia/Jakarta:20261214T093000',
  'RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,WE,FR;UNTIL=20261231T235959Z',
  'EXDATE;VALUE=DATE:20261225',
  'SUMMARY:Standup Pagi',
  'CATEGORIES:kerja,sprint',
  'PRIORITY:1',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:libur-002@team.example',
  'DTSTART;VALUE=DATE:20261224',
  'DTEND;VALUE=DATE:20261227',
  'SUMMARY:Cuti Bersama',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:rusak-003@team.example',
  'SUMMARY:Acara Tanpa Tanggal',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

console.log('Uji Fase B — Kalender Tahap 6 & 7:');

await uji('1. uraiIcsLanjut mengurai RRULE, EXDATE, TZID, all-day multi-hari, tag, prioritas, & entri tak didukung', () => {
  const h = icsMod.uraiIcsLanjut(CONTOH_ICS, { zonaBawaan: 'Asia/Jakarta' });
  assert.equal(h.namaKalender, 'Jadwal Tim Hara');
  assert.equal(h.acara.length, 2);
  assert.equal(h.takDidukung.length, 1);

  const standup = h.acara[0].acara;
  assert.equal(standup.judul, 'Standup Pagi');
  assert.equal(standup.zonaWaktu, 'Asia/Jakarta');
  assert.equal(standup.prioritas, 3);
  assert.equal(standup.penting, true);
  assert.deepEqual(standup.tag, ['kerja', 'sprint']);
  assert.equal(standup.pengulangan.frekuensi, 'mingguan');
  assert.deepEqual(standup.pengulangan.hari, [1, 3, 5]);
  assert.equal(standup.pengulangan.sampai, '2026-12-31');
  assert.deepEqual(standup.pengulangan.kecuali, ['2026-12-25']);

  const cuti = h.acara[1].acara;
  assert.equal(cuti.sepanjangHari, true);
  assert.equal(cuti.tanggalMulai, '2026-12-24');
  assert.equal(cuti.tanggalAkhir, '2026-12-26', 'DTEND eksklusif 20261227 -> akhir inklusif 2026-12-26');
});

await uji('2. Impor berulang 2x 100% idempoten (0 duplikat) & mode perbarui bekerja eksplisit', () => {
  const h1 = icsMod.uraiIcsLanjut(CONTOH_ICS, { zonaBawaan: 'Asia/Jakarta', sumberIcs: 'impor-tim' });
  const p1 = icsMod.analisisPratinjauIcs(h1, []);
  assert.equal(p1.baru.length, 2);
  assert.equal(p1.duplikat.length, 0);

  const r1 = icsMod.terapkanImporIcs(p1, [], { kategori: 'work', sumberIcs: 'impor-tim' });
  assert.equal(r1.ditambah, 2);
  assert.equal(r1.daftarBaru.length, 2);

  // Impor file yang sama kedua kali -> semua terdeteksi duplikat & dilewati!
  const p2 = icsMod.analisisPratinjauIcs(h1, r1.daftarBaru);
  assert.equal(p2.baru.length, 0);
  assert.equal(p2.duplikat.length, 2);
  const r2 = icsMod.terapkanImporIcs(p2, r1.daftarBaru, { modeDuplikat: 'lewati' });
  assert.equal(r2.ditambah, 0);
  assert.equal(r2.dilewati, 2);
  assert.equal(r2.daftarBaru.length, 2);

  // Mode perbarui eksplisit memperbarui acara berdasar UID
  const r3 = icsMod.terapkanImporIcs(p2, r1.daftarBaru, { modeDuplikat: 'perbarui', kategori: 'study' });
  assert.equal(r3.diperbarui, 2);
  assert.equal(r3.daftarBaru[0].kategori, 'study');
});

await uji('3. bangunIcsSelektif menyaring lapisan, kategori, & rentang tanggal secara akurat', () => {
  const h = icsMod.uraiIcsLanjut(CONTOH_ICS, { zonaBawaan: 'Asia/Jakarta', sumberIcs: 'impor-tim', kategori: 'work' });
  const events = h.acara.map(x => x.acara);

  const hanyaImpor = icsMod.bangunIcsSelektif({
    events, sertakanTenggat: false, sertakanAcara: false, sertakanImpor: true,
    dariIso: '2026-12-20', sampaiIso: '2026-12-31',
  });
  assert.equal(hanyaImpor.jumlahEntri, 1, 'Hanya Cuti Bersama (2026-12-24) yang masuk rentang');
  assert.ok(hanyaImpor.teks.includes('SUMMARY:Cuti Bersama'));

  const tanpaImpor = icsMod.bangunIcsSelektif({
    events, sertakanTenggat: false, sertakanAcara: true, sertakanImpor: false,
  });
  assert.equal(tanpaImpor.jumlahEntri, 0);
});

await uji('4. UI Modal Pratinjau Impor & Ekspor Selektif + Lapisan Impor + i18n EN/JA', async () => {
  state.acaraKalender = [];
  await tugasMod.bukaPratinjauImporIcs(CONTOH_ICS);
  const modal = document.getElementById('kal-ics-modal');
  assert.ok(modal, 'Modal pratinjau harus terbuka');
  assert.ok(modal.textContent.includes('Standup Pagi'));
  modal.querySelector('[data-kics="terapkan"]')?.click();
  assert.equal(state.acaraKalender.length, 2);
  assert.ok(state.acaraKalender[0].sumberIcs, 'Acara masuk ke lapisan kalender impor');

  tugasMod.bukaDialogEksporIcs();
  const exp = document.getElementById('kal-ics-modal');
  assert.ok(exp && exp.querySelector('#kexp-impor'));
  exp.querySelector('[data-kexp="tutup"]')?.click();

  const html = tugasMod.tugasView();
  assert.ok(html.includes('data-kal-lapisan="impor"'));
  assert.ok(html.includes('data-kal-prioritas'));
  assert.ok(html.includes('data-kal-tag'));
  assert.ok(html.includes('data-ics-selektif'));

  for (const k of ['Kalender impor', 'Pratinjau Impor Kalender (.ics)', 'Ekspor Kalender Selektif (.ics)', 'Filter prioritas', 'Filter tag']) {
    assert.ok(en[k], `EN hilang: ${k}`);
    assert.ok(ja[k], `JA hilang: ${k}`);
  }
});

console.log(`\nSemua ${lulus} uji Fase B (Kalender Tahap 6 & 7) LULUS.`);
