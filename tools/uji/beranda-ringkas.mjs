/* Uji Beranda Paket 5.4 — Widget "Ringkasan Harian Adaptif" (Morning Briefing & Evening Wrap-Up):
   1. Slot widget 'ringkas' terdaftar lengkap di URUTAN_WIDGET_BAWAAN & DAFTAR_WIDGET_BERANDA (aktif default).
   2. Adaptasi fase waktu: pagi (04:00..16:59) -> Morning Briefing, malam (17:00..03:59) -> Evening Wrap-Up + saklar manual.
   3. Pengumpulan data harian menghormati privasi (catatan terkunci & sampah tidak pernah bocor).
   4. Simpan 1-ketuk ke Jurnal Catatan: menghasilkan blok asli Catatan Hara (#jurnal, #ringkasan) & tombol Buka Jurnal.
   5. Anti-XSS total & paritas 100% kamus i18n EN & JA untuk docs/home/beranda-ringkas.js. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="bh-ringkas-wadah"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;

const verMatch = fs.readFileSync('docs/home/beranda-ringkas.js', 'utf8').match(/\?v=\d+/);
const vq = verMatch ? verMatch[0] : '';

const {
  URUTAN_WIDGET_BAWAAN, DAFTAR_WIDGET_BERANDA, ambilTemaBeranda,
} = await import(`../../docs/home/beranda-tema.js${vq}`);
const {
  tentukanModeRingkasan, aturModeRingkasan,
  simpanCatatanRefleksiHari, kumpulkanDataRingkasanHarian,
  susunMarkdownJurnalHarian, simpanRingkasanKeJurnal, ringkasWidgetHtml,
} = await import(`../../docs/home/beranda-ringkas.js${vq}`);
const { simpanSlotFokus } = await import(`../../docs/home/beranda-fokus.js${vq}`);
const { state } = await import(`../../docs/core/store.js${vq}`);
const { EN } = await import(`../../docs/core/bahasa-en.js${vq}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js${vq}`);

let lolos = 0;
let gagal = 0;
function uji(nama, fn) {
  try {
    fn();
    console.log(`  ✓ ${nama}`);
    lolos++;
  } catch (err) {
    console.error(`  ✗ ${nama}\n   `, err.message);
    gagal++;
  }
}

console.log('=== Uji Beranda Paket 5.4: Widget "Ringkasan Harian Adaptif" ===');

uji('1. Slot widget "ringkas" terdaftar di beranda-tema.js & aktif default', () => {
  assert.ok(URUTAN_WIDGET_BAWAAN.includes('ringkas'), 'ringkas ada di URUTAN_WIDGET_BAWAAN');
  assert.ok(DAFTAR_WIDGET_BERANDA.some(w => w.id === 'ringkas' && w.bawaan === true), 'ringkas terdaftar sebagai widget bawaan');
  const tema = ambilTemaBeranda();
  assert.equal(tema.widget.tampil.ringkas, true, 'tampil.ringkas aktif default');
});

const {aturTenang,jamTenang} = await import(`../../docs/home/fase-harian.js${vq}`);
uji('6E. Empat fase dan jam tenang lintas tengah malam', () => {
  const saat = h => new Date(2026,11,11,h);
  aturModeRingkasan('');
  for (const [h,fase] of [[3,'malam'],[4,'pagi'],[11,'siang'],[15,'sore'],[19,'malam']]) {
    const html = ringkasWidgetHtml(null,saat(h));
    assert.ok(html.includes(`data-fase="${fase}"`));
    assert.equal(html.match(/aria-selected="true"/g).length,1);
  }
  aturTenang(true);
  for (const h of [21,22,0,5,6]) assert.equal(jamTenang(saat(h)),h>=22 || h<6);
  assert.match(ringkasWidgetHtml(null,saat(23)),/Waktunya beristirahat/);
  aturTenang(false);
  assert.equal(jamTenang(saat(23)),false);
});

uji('2. Adaptasi fase waktu Pagi ↔ Malam & override manual', () => {
  assert.equal(tentukanModeRingkasan(new Date(2026, 11, 11, 7, 30)), 'pagi');
  assert.equal(tentukanModeRingkasan(new Date(2026, 11, 11, 16, 59)), 'pagi');
  assert.equal(tentukanModeRingkasan(new Date(2026, 11, 11, 17, 0)), 'malam');
  assert.equal(tentukanModeRingkasan(new Date(2026, 11, 11, 2, 15)), 'malam');

  aturModeRingkasan('');
  const htmlPagi = ringkasWidgetHtml(ambilTemaBeranda(), new Date(2026, 11, 11, 8, 0));
  assert.ok(htmlPagi.includes('mode-pagi') && htmlPagi.includes('id="bh-rg-intensi"'), 'Morning Briefing dirender di pagi hari');

  const htmlMalam = ringkasWidgetHtml(ambilTemaBeranda(), new Date(2026, 11, 11, 21, 0));
  assert.ok(htmlMalam.includes('mode-malam') && htmlMalam.includes('id="bh-rg-refleksi"'), 'Evening Wrap-Up dirender di malam hari');

  aturModeRingkasan('malam');
  const htmlPaksa = ringkasWidgetHtml(ambilTemaBeranda(), new Date(2026, 11, 11, 8, 0));
  assert.ok(htmlPaksa.includes('mode-malam'), 'override manual ke mode malam bekerja');
  aturModeRingkasan('');
});

uji('3. Pengumpulan data harian akurat & menghormati privasi catatan terkunci/sampah', () => {
  localStorage.clear();
  const tgl = new Date(2026, 11, 11, 20, 30);
  const hari = '2026-12-11';
  simpanSlotFokus(0, 'Rilis Paket 5.4', { selesai: true }, hari);
  simpanSlotFokus(1, 'Uji regresi penuh', { selesai: false }, hari);
  localStorage.setItem('hara.beranda.bento.fokus.v1', JSON.stringify({ hari, sesiHari: 2, menitHari: 50 }));
  localStorage.setItem('hara.beranda.bento.mood.v1', JSON.stringify({ [hari]: 'cerah' }));
  simpanCatatanRefleksiHari(hari, { intensi: 'Fokus tenang', refleksi: 'Progres mulus hari ini!' });

  const notesMock = [
    { id: 'n-lock', locked: true, blocks: [{ id: 'b1', type: 'todo', content: 'Rahasia', meta: { checked: true } }] },
    { id: 'n-del', deletedAt: Date.now(), blocks: [{ id: 'b2', type: 'todo', content: 'Sampah', meta: { checked: false } }] },
    { id: 'n-ok', blocks: [
      { id: 'b3', type: 'todo', content: 'Selesai A', meta: { checked: true } },
      { id: 'b4', type: 'todo', content: 'Belum B', meta: { checked: false } },
    ] },
  ];
  state.notes = notesMock;
  const data = kumpulkanDataRingkasanHarian(tgl, {
    notes: notesMock,
    cekTerlihat: n => !n.locked,
    cuaca: { suhu: 29, ket: 'Cerah', namaKota: 'Balikpapan' },
    agenda: [{ waktu: '10:00', judul: 'Review Desain' }],
  });
  const cuaca = suhu => kumpulkanDataRingkasanHarian(tgl, { notes: [], agenda: [], cuaca: { suhu, label: "Cerah" } }).cuaca;
  assert.equal(cuaca("--°"), null);
  assert.equal(cuaca("29°C").suhu, "29°");
  assert.equal(cuaca(0).suhu, "0°");

  assert.equal(data.progFokus.selesai, 1);
  assert.equal(data.progFokus.terisi, 2);
  assert.equal(data.tugas.total, 2, 'catatan terkunci & sampah tidak ikut dihitung');
  assert.equal(data.tugas.selesai, 1);
  assert.equal(data.pomodoro.menit, 50);
  assert.equal(data.mood?.id, 'cerah');

  const md = susunMarkdownJurnalHarian(data, 'malam');
  assert.ok(md.includes('Rilis Paket 5.4') && md.includes('[x] Rilis Paket 5.4'));
  assert.ok(md.includes('Progres mulus hari ini!'));
  assert.ok(!md.includes('Rahasia') && !md.includes('Sampah'), 'privasi terjaga penuh di Markdown');
});

uji('4. Simpan 1-ketuk ke Jurnal Catatan membuat catatan bertag #jurnal #ringkasan', () => {
  localStorage.clear();
  state.notes = [];
  const tgl = new Date(2026, 11, 11, 21, 0);
  simpanSlotFokus(0, 'Selesaikan 5.4', { selesai: true }, '2026-12-11');
  simpanCatatanRefleksiHari('2026-12-11', { refleksi: 'Hari yang produktif dan tenang.' });

  const res = simpanRingkasanKeJurnal(tgl, { mode: 'malam', simpanStore: false });
  assert.equal(res.ok, true);
  assert.ok(res.jumlahBlok >= 3, 'Markdown terkonversi menjadi blok asli Catatan Hara');
  const note = state.notes.find(n => n.id === res.noteId);
  assert.ok(note, 'catatan baru ditambahkan ke state.notes');
  assert.ok(note.tags.includes('jurnal') && note.tags.includes('ringkasan'), 'tag #jurnal & #ringkasan terpasang');

  // Render ulang widget -> tombol Buka Jurnal Hari Ini muncul
  const html = ringkasWidgetHtml(ambilTemaBeranda(), tgl);
  assert.ok(html.includes('data-rg="buka-jurnal"'), 'tombol Buka Jurnal Hari Ini aktif setelah disimpan');
});

uji('5. Anti-XSS total & paritas 100% kamus i18n EN & JA untuk docs/home/beranda-ringkas.js', () => {
  localStorage.clear();
  state.notes = [];
  simpanCatatanRefleksiHari('2026-12-11', {
    intensi: '<img src=x onerror=alert(1)> Intensi',
    refleksi: '<script>alert(1)</script> Syukur',
  });
  const htmlMalam = ringkasWidgetHtml(ambilTemaBeranda(), new Date(2026, 11, 11, 21, 0));
  assert.ok(!htmlMalam.includes('<script>alert(1)'), 'tag script di refleksi ter-escape');
  const htmlPagi = ringkasWidgetHtml(ambilTemaBeranda(), new Date(2026, 11, 11, 8, 0));
  assert.ok(!htmlPagi.includes('<img src=x'), 'tag img XSS di intensi ter-escape');

  const src = fs.readFileSync('docs/home/beranda-ringkas.js', 'utf8');
  const kunci = new Set([
    'Ringkasan Harian (Briefing)',
    'Briefing pagi, rekap malam & simpan 1-ketuk ke Jurnal',
  ]);
  for (const m of src.matchAll(/\btr\(\s*'((?:\\'|[^'])+)'\s*\)/g)) {
    kunci.add(m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n'));
  }
  const missEn = [...kunci].filter(k => !(k in EN));
  const missJa = [...kunci].filter(k => !(k in JA));
  assert.deepEqual(missEn, [], `Kunci EN belum ada: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `Kunci JA belum ada: ${missJa.join(', ')}`);
});

if (gagal > 0) {
  console.error(`\n✗ ${gagal} gagal, ${lolos} lulus.`);
  process.exit(1);
}
console.log(`\n✓ Semua ${lolos} uji Beranda Paket 5.4 (Ringkasan Harian Adaptif) lulus!`);
