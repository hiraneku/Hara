/* Uji otomatis AI Hara v2 — Fase D: Life & Focus Director + Beranda Designer Pro. */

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

const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { ambilTemaBeranda } = await import(`../../docs/home/beranda-tema.js?v=${V}`);
const { ambilDaftarHabit, ambilCoretan } = await import(`../../docs/home/beranda-widget-ekstra.js?v=${V}`);
const { normalisasiAcara, timestampDariDinding } = await import(`../../docs/notes/kalender-acara-murni.js?v=${V}`);
const { isoDariDate, zonaLokal } = await import(`../../docs/asisten/rag-lokal.js?v=${V}`);
const EFEK_MOD = await import(`../../docs/musik/efek.js?v=${V}`);
const { jalankanTool, daftarSkemaTools, batalkanAksiAgenTerakhir } = await import(`../../docs/asisten/tools.js?v=${V}`);

assert.ok(daftarSkemaTools().length >= 60, 'Total tool harus >= 60 pasca Fase D');

/* 1. Uji kalender_time_block tanpa bentrok + Undo */
const iso = isoDariDate(new Date());
localStorage.setItem('hara.beranda.top3.v1', JSON.stringify({
  hari: {
    [iso]: {
      item: [
        { teks: 'Selesaikan arsitektur API', selesai: false },
        { teks: 'Tulis dokumentasi rilis', selesai: false },
        { teks: 'Sudah beres', selesai: true },
      ],
    },
  },
}));
const zona = zonaLokal();
const rapatPagi = normalisasiAcara({
  id: 'ac_sibuk_1',
  judul: 'Rapat Tim',
  mulai: timestampDariDinding(iso, '09:00', zona),
  selesai: timestampDariDinding(iso, '10:00', zona),
  zona,
});
state.acaraKalender = [rapatPagi];

const rTb = await jalankanTool('kalender_time_block', { tanggal: iso, jamMulai: 9, jamSelesai: 17, durasiMenit: 60 });
assert.equal(rTb.ok, true);
assert.equal(state.acaraKalender.length, 3, 'Harus menjadwalkan 2 blok fokus di samping 1 rapat sibuk');
const blokBaru = state.acaraKalender.filter(a => a.id !== 'ac_sibuk_1');
assert.ok(blokBaru.every(b => b.mulai >= rapatPagi.selesai), 'Blok fokus tidak boleh bentrok dengan rapat 09:00-10:00');

await batalkanAksiAgenTerakhir();
assert.equal(state.acaraKalender.length, 1, 'Undo Auto Time-Blocking wajib menghapus blok yang dibuat');

/* 2. Uji fokus_ritual_deep_work */
const rDw = await jalankanTool('fokus_ritual_deep_work', {
  topik: 'Deep Work Modul Audio',
  menit: 50,
  ambience: false,
  musikLofi: true,
});
assert.equal(rDw.ok, true);
assert.equal(JSON.parse(localStorage.getItem('hara.beranda.bento.fokus.v1')).menitFokus, 50);
assert.equal(EFEK_MOD.ambilEfek().reverb.aktif, true, 'musikLofi=true wajib mengaktifkan efek lofi');
await batalkanAksiAgenTerakhir();

/* 3. Uji beranda_habit_atur (tambah -> toggle -> daftar -> hapus -> Undo) */
const rHAdd = await jalankanTool('beranda_habit_atur', { aksi: 'tambah', nama: 'Meditasi 10 Menit' });
assert.equal(rHAdd.ok, true);
assert.equal(ambilTemaBeranda().widget.tampil.habit, true, 'Menambah habit wajib menampilkan widget habit');
assert.ok(ambilDaftarHabit().some(h => h.nama === 'Meditasi 10 Menit'));

const rHTog = await jalankanTool('beranda_habit_atur', { aksi: 'toggle', nama: 'Meditasi 10 Menit' });
assert.equal(rHTog.ok, true);
assert.match(rHTog.teks, /streak saat ini: 1 hari/);

const rHList = await jalankanTool('beranda_habit_atur', { aksi: 'daftar' });
assert.equal(rHList.ok, true);
assert.match(rHList.teks, /Meditasi 10 Menit/);

const rHDel = await jalankanTool('beranda_habit_atur', { aksi: 'hapus', nama: 'Meditasi 10 Menit' });
assert.equal(rHDel.ok, true);
assert.ok(!ambilDaftarHabit().some(h => h.nama === 'Meditasi 10 Menit'));
await batalkanAksiAgenTerakhir();
assert.ok(ambilDaftarHabit().some(h => h.nama === 'Meditasi 10 Menit'), 'Undo hapus habit wajib memulihkan habit');

/* 4. Uji beranda_coretan_atur + Undo */
const rCor = await jalankanTool('beranda_coretan_atur', { aksi: 'ganti', isi: 'Ide fitur baru: AI Routines' });
assert.equal(rCor.ok, true);
assert.equal(ambilCoretan(), 'Ide fitur baru: AI Routines');
assert.equal(ambilTemaBeranda().widget.tampil.coretan, true);
await batalkanAksiAgenTerakhir();
assert.equal(ambilCoretan(), '');

/* 5. Uji beranda_desain_atur + Full Snapshot Undo */
const temaSebelum = ambilTemaBeranda();
const rDes = await jalankanTool('beranda_desain_atur', {
  jam: 'flip',
  font: 'serif',
  partikel: 'sakura',
  quote: 'Tenang dan tajam.',
  gayaKartu: 'bening',
  opasitasKartu: 40,
  rim: false,
  warnaAksen: '#E07A5F',
  widgetId: 'kilas',
  widgetTampil: true,
});
assert.equal(rDes.ok, true);
const temaSesudah = ambilTemaBeranda();
assert.equal(temaSesudah.hero.jam, 'flip');
assert.equal(temaSesudah.hero.font, 'serif');
assert.equal(temaSesudah.hero.partikel, 'sakura');
assert.equal(temaSesudah.hero.quoteKustom, 'Tenang dan tajam.');
assert.equal(temaSesudah.kartu.gaya, 'bening');
assert.equal(temaSesudah.kartu.opasitas, 40);
assert.equal(temaSesudah.kartu.rim, false);
assert.equal(temaSesudah.aksen.warna, '#E07A5F');
assert.equal(temaSesudah.widget.tampil.kilas, true);

await batalkanAksiAgenTerakhir();
const temaPulih = ambilTemaBeranda();
assert.equal(temaPulih.hero.jam, temaSebelum.hero.jam, 'Undo desain Beranda wajib memulihkan jam asli');
assert.equal(temaPulih.hero.partikel, temaSebelum.hero.partikel, 'Undo desain Beranda wajib memulihkan partikel asli');

console.log('✓ Semua uji AI Hara v2 Fase D (Life & Focus Director + Beranda Designer Pro) LULUS');
process.exit(0);
