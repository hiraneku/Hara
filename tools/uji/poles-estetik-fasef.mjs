/**
 * Uji otomatis Fase F — Poles Estetik Tambahan:
 *  1. Auto-Tema Beranda sesuai waktu hari
 *  2. Mode Light Frost Glass saat tema Terang aktif
 *  3. Musik Crossfade & Hara Wrapped Mini (Bagikan ke Jurnal)
 *  4. Catatan Suara Pintar (Voice-to-Structured-Note)
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/home/beranda-tema.js'), 'utf8').match(/\?v=(\d+)/)
  || readFileSync(resolve(ROOT, 'docs/musik/wrapped.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM(`<!doctype html><html><body></body></html>`, { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Event = dom.window.Event;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

const temaMod = await muat('docs/home/beranda-tema.js');
const themeCore = await muat('docs/core/theme.js');
const berandaMod = await muat('docs/home/beranda.js');
const riwayatMusik = await muat('docs/musik/riwayat.js');
const wrappedMod = await muat('docs/musik/wrapped.js');
const suaraPintar = await muat('docs/notes/suara-pintar.js');
const storeMod = await muat('docs/core/store.js');
const { EN } = await muat('docs/core/bahasa-en.js');
const { JA } = await muat('docs/core/bahasa-ja.js');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

console.log('Uji Fase F — Poles Estetik Tambahan:');

await uji('1. Auto-Tema Beranda memilih tema kurasi akurat sesuai Pagi/Siang/Senja/Malam', () => {
  assert.equal(temaMod.pilihTemaKurasiWaktu(7), 'matcha');
  assert.equal(temaMod.pilihTemaKurasiWaktu(13), 'nordic');
  assert.equal(temaMod.pilihTemaKurasiWaktu(17), 'autumn');
  assert.equal(temaMod.pilihTemaKurasiWaktu(22), 'obsidian');
  assert.equal(temaMod.pilihTemaKurasiWaktu(2), 'obsidian');

  temaMod.ubahTemaBeranda(c => ({ ...c, latar: { ...c.latar, autoTemaWaktu: true } }));
  const hasil = temaMod.terapkanAutoTemaWaktu(17);
  assert.equal(hasil.latar.autoTemaWaktu, true);
  assert.equal(hasil.aksen.warna, '#EBB678'); // Autumn Tea
});

await uji('2. Mode Light Frost Glass aktif di #bh-root saat tema Terang & CSS tersedia', () => {
  localStorage.setItem('hara.theme', 'light');
  themeCore.terapkan();
  temaMod.ubahTemaBeranda(c => ({ ...c, kartu: { ...c.kartu, frostTerang: true } }));
  const html = berandaMod.berandaView();
  assert.ok(html.includes('bh-light-frost'), 'Kelas .bh-light-frost wajib muncul di mode Terang');

  const css = readFileSync(resolve(ROOT, 'docs/styles/beranda.css'), 'utf8');
  assert.ok(css.includes('.beranda.bh-light-frost'));
});

await uji('3. Musik Crossfade & Hara Wrapped Mini menghitung rekap & membagikan ke Jurnal', () => {
  assert.equal(wrappedMod.aturDurasiCrossfade(4), 4);
  assert.equal(wrappedMod.durasiCrossfade(), 4);

  let rampedTo = null;
  const mockGain = {
    gain: {
      cancelScheduledValues() {},
      setValueAtTime() {},
      linearRampToValueAtTime(val, endTime) { rampedTo = { val, endTime }; },
    },
  };
  const okFade = wrappedMod.terapkanCrossfadeMasuk(mockGain, { currentTime: 10 }, 4);
  assert.equal(okFade, true);
  assert.deepEqual(rampedTo, { val: 1, endTime: 14 });

  riwayatMusik.hapusRiwayat();
  const t0 = Date.now() - 60000;
  riwayatMusik.catatPutar('lagu-1', t0, 210);
  riwayatMusik.catatPutar('lagu-1', t0 + 30000, 210);
  riwayatMusik.catatPutar('lagu-2', t0 + 50000, 180);

  const katalog = [
    { id: 'lagu-1', judul: 'Hujan Kyoto', artis: 'Lofi Studio', durasi: 210 },
    { id: 'lagu-2', judul: 'Senja Matcha', artis: 'Hara Acoustic', durasi: 180 },
  ];
  const wr = wrappedMod.hitungWrappedMini(katalog, 30);
  assert.equal(wr.totalPutar, 3);
  assert.equal(wr.totalMenit, 10);
  assert.equal(wr.topLagu[0].judul, 'Hujan Kyoto');
  assert.equal(wr.topLagu[0].putar, 2);

  storeMod.state.notes = [];
  const jurnal = wrappedMod.bagikanWrappedKeJurnal(wr);
  assert.ok(jurnal && jurnal.blocks.some(b => b.s.includes('Hujan Kyoto')));
  assert.equal(storeMod.state.notes.length, 1);

  wrappedMod.bukaModalWrappedMini(katalog);
  assert.ok(document.getElementById('hv-wrapped-modal'));
  wrappedMod.tutupModalWrappedMini();
});

await uji('4. Catatan Suara Pintar mengonversi ucapan menjadi judul, poin, todo, & tag otomatis', () => {
  const transkrip = 'Rapat produk hari ini berjalan sangat lancar. Jangan lupa kirim revisi presentasi besok. Perlu beli kopi untuk tim kantor.';
  const h = suaraPintar.strukturkanTranskripSuara(transkrip);
  assert.ok(h.judul.includes('Rapat produk'));
  assert.equal(h.tugas.length, 2);
  assert.ok(h.tugas.some(t => /kirim revisi presentasi/i.test(t)));
  assert.ok(h.tags.includes('suara') && h.tags.includes('kerja') && h.tags.includes('belanja'));

  const { catatan } = suaraPintar.simpanSuaraJadiCatatan(transkrip);
  assert.ok(catatan.blocks.some(b => b.t === 'todo'));
  assert.ok(storeMod.state.notes.some(n => n.id === catatan.id));

  suaraPintar.bukaModalCatatanSuaraPintar();
  assert.ok(document.getElementById('hv-suara-modal'));
  suaraPintar.tutupModalCatatanSuaraPintar();

  for (const k of [
    'Auto-Tema Beranda sesuai waktu',
    'Mode Light Frost Glass',
    'Hara Wrapped Mini',
    'Catatan Suara Pintar',
  ]) {
    assert.ok(EN[k], `EN kurang: ${k}`);
    assert.ok(JA[k], `JA kurang: ${k}`);
  }
});

console.log(`\nSemua ${lulus} uji Fase F (Poles Estetik Tambahan) LULUS.`);
