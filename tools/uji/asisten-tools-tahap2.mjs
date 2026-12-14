/* Uji Tahap 2 — Ekspansi Tool Ekosistem Penuh Hara (22 -> 39 Tool):
   - Catatan Pro & Jurnal: catatan_baca (hormati privasi terkunci), catatan_edit (Markdown->blok), catatan_tag_atur, jurnal_tulis
   - Kalender Cerdas: kalender_cari_slot, kalender_ubah_agenda, kalender_hapus_agenda (destruktif 1-ketuk)
   - Beranda & Fokus: beranda_top3_atur, beranda_mood_catat, beranda_tema_atur, fokus_mulai, ambience_atur
   - Musik Pro: musik_dj_mood, musik_wrapped
   - Sistem & Vault: sistem_kesehatan_penyimpanan, sistem_bersihkan_cache, vault_buka */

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
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { daftarSkemaTools, daftarToolsOpenAi, jalankanTool } = await import(`../../docs/asisten/tools.js${q}`);
const { ambilTemaBeranda } = await import(`../../docs/home/beranda-tema.js${q}`);

console.log('=== UJI TAHAP 2: EKSPANSI 39 TOOL EKOSISTEM PENUH HARA ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

await uji('1. Jumlah tool terdaftar minimal 39 & seluruhnya tersedia di skema OpenAI', async () => {
  const skema = daftarSkemaTools();
  const openai = daftarToolsOpenAi({ izinkanWeb: true });
  assert.ok(skema.length >= 39, `Harusnya >= 39 tool, ditemukan ${skema.length}`);
  assert.equal(openai.length, skema.length);
});

await uji('2. Catatan Pro (catatan_baca, catatan_edit Markdown, catatan_tag_atur, & privasi terkunci) + Jurnal Hari Ini', async () => {
  state.notes = [
    makeNote({ title: 'Blueprint Hara', blocks: [makeBlock({ type: 'paragraph', content: 'Arsitektur dasar aplikasi Hara.' })] }),
  ];
  const rahasia = makeNote({ title: 'Brankas Sandi', blocks: [makeBlock({ type: 'paragraph', content: 'Sandi 1234' })] });
  rahasia.locked = true;
  state.notes.push(rahasia);

  const baca = await jalankanTool('catatan_baca', { kueri: 'Blueprint' });
  assert.equal(baca.ok, true);
  assert.ok(baca.teks.includes('Arsitektur dasar'));

  const bacaKunci = await jalankanTool('catatan_baca', { kueri: 'Brankas' });
  assert.equal(bacaKunci.ok, false, 'Catatan terkunci tidak boleh dibaca');

  const edit = await jalankanTool('catatan_edit', {
    kueri: 'Blueprint',
    isiMarkdown: '## Target Tahap 2\n- [ ] Tambah 17 tool',
  });
  assert.equal(edit.ok, true);
  assert.ok(state.notes[0].blocks.some(b => b.type === 'todo'));

  const tagTambah = await jalankanTool('catatan_tag_atur', { kueri: 'Blueprint', tag: 'arsitektur', aksi: 'tambah' });
  assert.equal(tagTambah.ok, true);
  assert.ok(state.notes[0].tags.includes('arsitektur'));
  const tagHapus = await jalankanTool('catatan_tag_atur', { kueri: 'Blueprint', tag: 'arsitektur', aksi: 'hapus' });
  assert.equal(tagHapus.ok, true);
  assert.ok(!state.notes[0].tags.includes('arsitektur'));

  const jurnal = await jalankanTool('jurnal_tulis', { isi: 'Hari ini produktif membangun AI Hara.', mood: 'semangat' });
  assert.equal(jurnal.ok, true);
  assert.ok(state.notes.some(n => n.tags?.includes('jurnal')));
});

await uji('3. Kalender Cerdas: tambah -> kalender_cari_slot -> kalender_ubah_agenda -> kalender_hapus_agenda (konfirmasi 1-ketuk)', async () => {
  state.acaraKalender = [];
  const tambah = await jalankanTool('kalender_tambah_agenda', {
    judul: 'Standup Tim',
    tanggalIso: '2026-12-20',
    jam: '10:00',
    durasiMenit: 60,
  });
  assert.equal(tambah.ok, true);

  const slot = await jalankanTool('kalender_cari_slot', { tanggalIso: '2026-12-20', durasiMenit: 60 });
  assert.equal(slot.ok, true);
  assert.ok(slot.teks.includes('08:00–10:00'));
  assert.ok(slot.teks.includes('11:00–21:00'));

  const ubah = await jalankanTool('kalender_ubah_agenda', {
    kueri: 'Standup',
    judulBaru: 'Standup Rilis',
    tanggalIso: '2026-12-20',
    jam: '14:00',
  });
  assert.equal(ubah.ok, true);
  assert.equal(state.acaraKalender[0].judul, 'Standup Rilis');

  /* Hapus agenda WAJIB butuh konfirmasi destruktif */
  const hapusMinta = await jalankanTool('kalender_hapus_agenda', { kueri: 'Standup' });
  assert.equal(hapusMinta.butuhKonfirmasi, true);
  assert.equal(state.acaraKalender.length, 1);

  const hapusOk = await jalankanTool('kalender_hapus_agenda', { kueri: 'Standup' }, { sudahKonfirmasi: true });
  assert.equal(hapusOk.ok, true);
  assert.equal(state.acaraKalender.length, 0);
});

await uji('4. Beranda & Fokus: Top 3 Fokus, Mood Harian, Tema Kurasi Beranda, Pomodoro, & Ambience', async () => {
  localStorage.clear();
  const f1 = await jalankanTool('beranda_top3_atur', { aksi: 'tambah', teks: 'Tuntaskan Tahap 2', slot: 1 });
  assert.equal(f1.ok, true);
  const fLihat = await jalankanTool('beranda_top3_atur', { aksi: 'lihat' });
  assert.ok(fLihat.teks.includes('Tuntaskan Tahap 2'));
  const fCentang = await jalankanTool('beranda_top3_atur', { aksi: 'centang', slot: 1 });
  assert.equal(fCentang.ok, true);
  assert.ok(fCentang.teks.includes('selesai'));

  const mood = await jalankanTool('beranda_mood_catat', { mood: 'fokus' });
  assert.equal(mood.ok, true);

  const tema = await jalankanTool('beranda_tema_atur', { temaId: 'kyoto' });
  assert.equal(tema.ok, true);
  assert.ok(ambilTemaBeranda());

  const pom = await jalankanTool('fokus_mulai', { menit: 45 });
  assert.equal(pom.ok, true);
  assert.ok(pom.teks.includes('45'));

  const amb = await jalankanTool('ambience_atur', { aksi: 'status' });
  assert.equal(amb.ok, true);
});

await uji('5. Musik Wrapped, Kesehatan Penyimpanan, Bersihkan Cache Aman, & Hara Vault', async () => {
  const wrap = await jalankanTool('musik_wrapped', { periodeHari: 30 });
  assert.equal(wrap.ok, true);
  assert.ok(wrap.teks.includes('Hara Wrapped Mini'));

  const sehat = await jalankanTool('sistem_kesehatan_penyimpanan', {});
  assert.equal(sehat.ok, true);
  assert.ok(sehat.teks.includes('Kesehatan Penyimpanan Hara'));

  const cache = await jalankanTool('sistem_bersihkan_cache', {});
  assert.equal(cache.ok, true);

  const vault = await jalankanTool('vault_buka', {});
  assert.equal(vault.ok, true);
});

console.log(`\nSemua ${lulus} uji Tahap 2 (39 Tool Ekosistem Penuh) LULUS 100%.`);
process.exit(0);
