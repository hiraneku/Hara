/* Uji Tahap 4 — Co-Pilot Studio Kreatif & Kontrol Agen:
   1. Total 44 Tool terdaftar lengkap di Registry & Native OpenAI Schema.
   2. Co-Pilot Renamer (`renamer_pola_buat`), Studio Piksel (`piksel_palet_buat` & `piksel_sprite_buat` 16x16), & Studio Foto (`foto_preset_rekomendasi`).
   3. Auto-Memory Cerdas (`memori_ingat_otomatis`) dengan deteksi duplikat.
   4. Undo 1-Ketuk Agen (`catatan_buat` -> `batalkanAksiAgenTerakhir()` mengembalikan state.notes seperti semula) & UI Jejak Langkah Agen di Layar Chat. */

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
const q = V ? `?v=${V}` : '';

const { state } = await import(`../../docs/core/store.js${q}`);
const {
  daftarSkemaTools, daftarToolsOpenAi, jalankanTool, adaUndoAgen, batalkanAksiAgenTerakhir,
} = await import(`../../docs/asisten/tools.js${q}`);
const { daftarProfilUser, resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const { sesiAktif, tambahPesan } = await import(`../../docs/asisten/simpan.js${q}`);
const { renderAsisten } = await import(`../../docs/asisten/layar.js${q}`);

console.log('=== UJI TAHAP 4: CO-PILOT STUDIO KREATIF (RENAMER, PIKSEL, FOTO) + UNDO AGEN + AUTO-MEMORY ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

await uji('1. Total >= 44 tool aktif di Tool Registry & OpenAI Function Calling Schema', async () => {
  const skema = daftarSkemaTools();
  const openai = daftarToolsOpenAi({ izinkanWeb: true });
  assert.ok(skema.length >= 44, `Harusnya >= 44 tool, ditemukan ${skema.length}`);
  assert.equal(openai.length, skema.length);
});

await uji('2. Co-Pilot Renamer, Studio Piksel (Palet + Sprite 16x16), & Studio Foto', async () => {
  localStorage.clear();
  const ren = await jalankanTool('renamer_pola_buat', {
    prefix: 'Liburan_',
    cari: 'IMG_',
    ganti: '',
    nomorUrut: true,
  });
  assert.equal(ren.ok, true);
  assert.ok(ren.teks.includes('Liburan_202601_001.jpg'));
  assert.ok(JSON.parse(localStorage.getItem('hara.renamer.polaAi.v1')).prefix === 'Liburan_');

  const pal = await jalankanTool('piksel_palet_buat', { tema: 'cyberpunk', warnaTambahan: '#ABCDEF' });
  assert.equal(pal.ok, true);
  assert.ok(pal.teks.includes('#FF2E93'));
  assert.ok(JSON.parse(localStorage.getItem('hara.pixel.paletAi.v1')).warna.length >= 6);

  const spr = await jalankanTool('piksel_sprite_buat', { bentuk: 'bintang', nama: 'Bintang Emas', warnaUtama: '#FFD700' });
  assert.equal(spr.ok, true);
  assert.ok(spr.teks.includes('Bintang Emas'));

  const foto = await jalankanTool('foto_preset_rekomendasi', { gaya: 'kodak' });
  assert.equal(foto.ok, true);
  assert.ok(foto.teks.includes('kodak'));
  assert.equal(JSON.parse(localStorage.getItem('hara.foto.resepAi.v1')).suhu, 16);
});

await uji('3. Auto-Memory Cerdas (memori_ingat_otomatis) + deteksi duplikat', async () => {
  localStorage.clear();
  resetCacheMemori();
  const m1 = await jalankanTool('memori_ingat_otomatis', { fakta: 'Suka kopi arabika tanpa gula', kategori: 'preferensi' });
  assert.equal(m1.ok, true);
  assert.equal(daftarProfilUser().length, 1);

  const mDup = await jalankanTool('memori_ingat_otomatis', { fakta: 'Suka kopi arabika tanpa gula', kategori: 'preferensi' });
  assert.equal(mDup.ok, true);
  assert.equal(daftarProfilUser().length, 1, 'Duplikat tidak boleh disimpan dua kali');
});

await uji('4. Kontrol Agen: Undo 1-Ketuk & Render Jejak Langkah Agen di Layar Chat', async () => {
  state.notes = [];
  const resBuat = await jalankanTool('catatan_buat', { judul: 'Eksperimen Agen', isi: 'Isi percobaan' });
  assert.equal(resBuat.ok, true);
  assert.equal(state.notes.length, 1);
  assert.equal(adaUndoAgen(), true);

  /* Render balasan AI dengan jejakLangkah -> badge & tombol Undo tampil */
  const sesi = sesiAktif();
  tambahPesan(sesi.id, {
    peran: 'assistant',
    teks: 'Sudah kubuatkan catatan Eksperimen Agen.',
    sumber: 'aksi',
    jejakLangkah: [{ langkah: 1, tool: 'catatan_buat', ok: true }],
  });
  const html = renderAsisten();
  assert.ok(html.includes('as-agen-trace'));
  assert.ok(html.includes('catatan_buat'));
  assert.ok(html.includes('data-as="undo-agen"'));

  /* Klik Undo -> catatan yang baru dibuat langsung dibatalkan! */
  const resUndo = await batalkanAksiAgenTerakhir();
  assert.equal(resUndo.ok, true);
  assert.equal(state.notes.length, 0);
});

console.log(`\nSemua ${lulus} uji Tahap 4 (Co-Pilot Studio Kreatif & Kontrol Agen) LULUS 100%.`);
process.exit(0);
