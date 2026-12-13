/**
 * Uji otomatis Beranda — Grid Bento 2-Kolom ("Bento Glass Deck"):
 *   1. Progres tugas (hari ini, fallback semua tugas, & privasi catatan terkunci)
 *   2. Riwayat Mood 7 hari terakhir & toggle Mood hari ini
 *   3. Kalkulasi Hitung Mundur (mendatang, hari ini, lewat, & progres bar)
 *   4. State & DOM Bento (Fokus Pomodoro Ring, toggle tema, & Mini Modal Countdown)
 *   5. CSS & i18n EN/JA lengkap tanpa merusak fondasi Beranda
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="bh-root"><div id="bh-bento-wadah"></div></div><div id="toast"></div></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;

const {
  hitungProgresTugas, ambilRiwayatMood7Hari, hitungInfoCountdown,
  bentoDeckHtml, aturPresetFokus, toggleModeFokus, setMoodHariIni,
  tambahAtauUbahCountdown, hapusCountdown, bukaModalCountdown, tutupModalCountdown,
} = await import('../../docs/home/beranda-bento.js');
const { normalisasiTemaBeranda } = await import('../../docs/home/beranda-tema.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
function tes(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('▶ Uji Beranda — Grid Bento 2-Kolom (Fokus, Progres/Mood, & Countdown)');

tes('1. hitungProgresTugas: prioritas tugas hari ini, fallback semua, & hormati catatan terkunci', () => {
  const skrg = new Date(2026, 11, 13, 10, 0, 0); // 2026-12-13
  const notes = [
    {
      id: 'n1',
      blocks: [
        { type: 'todo', content: '2026-12-13 Rapat pagi', meta: { checked: true } },
        { type: 'todo', content: '2026-12-13 Kirim desain', meta: { checked: false } },
        { type: 'todo', content: 'Belanja biasa tanpa tenggat', meta: { checked: false } },
      ],
    },
    {
      id: 'n2',
      locked: true,
      blocks: [{ type: 'todo', content: '2026-12-13 Rahasia', meta: { checked: false } }],
    },
  ];
  const rHari = hitungProgresTugas(notes, skrg, n => !n.locked);
  assert.deepEqual(rHari, { selesai: 1, total: 2, persen: 50, cakupan: 'hari' });

  // Fallback ke semua checklist saat belum ada tugas bertenggat hari ini
  const rSemua = hitungProgresTugas([
    { id: 'n3', blocks: [
      { type: 'todo', content: 'A', meta: { checked: true } },
      { type: 'todo', content: 'B', meta: { checked: true } },
      { type: 'todo', content: 'C', meta: { checked: false } },
    ] },
  ], skrg, () => true);
  assert.deepEqual(rSemua, { selesai: 2, total: 3, persen: 67, cakupan: 'semua' });
});

tes('2. ambilRiwayatMood7Hari: tepat 7 hari & warna mood terpetakan', () => {
  const skrg = new Date(2026, 11, 13, 12, 0, 0);
  const tujuh = ambilRiwayatMood7Hari({ '2026-12-13': 'cerah', '2026-12-11': 'fokus' }, skrg);
  assert.equal(tujuh.length, 7);
  assert.equal(tujuh[6].iso, '2026-12-13');
  assert.equal(tujuh[6].hariIni, true);
  assert.equal(tujuh[6].moodId, 'cerah');
  assert.ok(tujuh[6].warna.startsWith('#'));
  assert.equal(tujuh[4].moodId, 'fokus');
});

tes('3. hitungInfoCountdown: mendatang, tepat hari ini, & sudah lewat', () => {
  const skrg = new Date(2026, 11, 13, 12, 0, 0);
  const depan = hitungInfoCountdown({ judul: 'Liburan', targetIso: '2026-12-23', dibuatIso: '2026-12-03', ikon: 'plane' }, skrg);
  assert.equal(depan.selisihHari, 10);
  assert.equal(depan.angkaTampil, '10');
  assert.equal(depan.persenProgres, 50);

  const tepat = hitungInfoCountdown({ judul: 'Hari H', targetIso: '2026-12-13', dibuatIso: '2026-12-01', ikon: 'star' }, skrg);
  assert.equal(tepat.selisihHari, 0);
  assert.equal(tepat.persenProgres, 100);

  const lewat = hitungInfoCountdown({ judul: 'Lalu', targetIso: '2026-12-10', dibuatIso: '2026-12-01', ikon: 'heart' }, skrg);
  assert.equal(lewat.selisihHari, -3);
  assert.equal(lewat.angkaTampil, '3');
});

tes('4. Render Bento, toggle tema On/Off, Pomodoro preset, Mood, & CRUD Countdown', () => {
  const tOn = normalisasiTemaBeranda({});
  assert.equal(tOn.kartu.bento, true);
  const wadah = document.getElementById('bh-bento-wadah');
  wadah.innerHTML = bentoDeckHtml(tOn);
  assert.ok(wadah.querySelector('#bh-bn-fokus') && wadah.querySelector('#bh-bn-kanan'));

  assert.equal(bentoDeckHtml(normalisasiTemaBeranda({ kartu: { bento: false } })), '');

  aturPresetFokus(15);
  assert.equal(document.getElementById('bh-bn-time').textContent, '15:00');
  toggleModeFokus();
  assert.equal(document.getElementById('bh-bn-time').textContent, '05:00');

  setMoodHariIni('tenang');
  assert.ok(wadah.querySelector('[data-bn-mood="tenang"].on'));

  const cd = tambahAtauUbahCountdown({ judul: 'Rilis Hara', targetIso: '2026-12-31', ikon: 'star' });
  assert.ok(cd && cd.id);
  bukaModalCountdown({ editId: cd.id });
  const modal = document.getElementById('bh-cd-bg');
  assert.ok(modal && modal.querySelector('[data-tutup]'), 'modal countdown wajib punya data-tutup untuk Android Back');
  tutupModalCountdown();
  assert.equal(hapusCountdown(cd.id), true);
});

tes('5. CSS Bento & i18n EN/JA lengkap tanpa merusak fondasi Beranda', () => {
  const css = fs.readFileSync('docs/styles/beranda.css', 'utf8');
  assert.ok(css.includes('body.layar-beranda .head { display: none; }'));
  assert.ok(css.includes('.bh-bento') && css.includes('.bh-bn-ring') && css.includes('.bh-bn-week'));
  for (const k of ['Timer Fokus', 'Hitung Mundur', 'Progres & Mood', 'Grid Bento (Fokus & Progres)']) {
    assert.ok(EN[k], `EN hilang: ${k}`);
    assert.ok(JA[k], `JA hilang: ${k}`);
  }
});

console.log(`✅ Semua ${lulus} pengujian Beranda Bento 2-Kolom LULUS!`);
