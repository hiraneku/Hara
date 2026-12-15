/* Uji menyeluruh: Ritme Harian (streak manusiawi, hari istirahat, heatmap, korelasi fokus, sinkron Beranda Bento, DOM). */
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const {
  hitungStreakManusiawi, bangunHeatmapRitme, hitungWawasanRitme, jawabTanyaRitme,
  eksporRitmeCsv, dataRitmeAwal,
} = await import('../../docs/ritme/logika.js');
const {
  muatRitme, simpanCheckInMood, toggleHabitTanggal, toggleHariIstirahat,
  tambahHabit, resetCacheRitmeUntukUji,
} = await import('../../docs/ritme/simpan.js');
const { renderRitme } = await import('../../docs/ritme/layar.js');

let lolos = 0;
function uji(nama, fn) {
  fn();
  lolos++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Ritme Harian ===');

uji('1. Streak manusiawi target harian melewati Hari Istirahat tanpa putus', () => {
  const h = { id: 'h1', nama: 'Jalan pagi', targetMingguan: 7, riwayat: ['2026-12-12', '2026-12-13', '2026-12-15'] };
  const sTanpa = hitungStreakManusiawi(h, [], '2026-12-15');
  assert.equal(sTanpa.nilai, 1);
  const sDengan = hitungStreakManusiawi(h, ['2026-12-14'], '2026-12-15');
  assert.equal(sDengan.nilai, 3);
  assert.equal(sDengan.satuan, 'hari');
});

uji('2. Target fleksibel mingguan (3x/minggu) menghitung streak dalam satuan minggu', () => {
  const h = {
    id: 'h2', nama: 'Olahraga', targetMingguan: 3,
    riwayat: ['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08', '2026-12-10', '2026-12-12', '2026-12-14', '2026-12-15'],
  };
  const s = hitungStreakManusiawi(h, [], '2026-12-15');
  assert.equal(s.satuan, 'minggu');
  assert.equal(s.nilai, 2); // 2 minggu penuh sebelumnya tercapai
  assert.equal(s.selesaiMingguIni, 2);
});

uji('3. Heatmap 26 minggu menandai level aktivitas & hari istirahat', () => {
  const d = dataRitmeAwal();
  d.hariIstirahat = ['2026-12-14'];
  d.habits[0].riwayat = ['2026-12-15'];
  const sel = bangunHeatmapRitme(d, '2026-12-15', 26);
  assert.equal(sel.length, 26 * 7);
  assert.equal(sel.find(c => c.tanggal === '2026-12-14').level, -1);
  assert.ok(sel.find(c => c.tanggal === '2026-12-15').level >= 1);
});

uji('4. Korelasi lokal Fokus >= 25 menit vs tanpa fokus & Asisten summary', () => {
  const d = dataRitmeAwal();
  d.jurnalMood = {
    '2026-12-15': { tanggal: '2026-12-15', mood: 'cerah', energi: 5, catatan: '', tags: [], fokusMenit: 50, waktu: 1 },
    '2026-12-14': { tanggal: '2026-12-14', mood: 'tenang', energi: 4, catatan: '', tags: [], fokusMenit: 30, waktu: 1 },
    '2026-12-13': { tanggal: '2026-12-13', mood: 'lelah', energi: 2, catatan: '', tags: [], fokusMenit: 0, waktu: 1 },
    '2026-12-12': { tanggal: '2026-12-12', mood: 'biasa', energi: 3, catatan: '', tags: [], fokusMenit: 0, waktu: 1 },
  };
  const w = hitungWawasanRitme(d, '2026-12-15', 30);
  assert.equal(w.totalCheckIn, 4);
  assert.ok(w.selisihFokus > 1.5, `selisihFokus harus positif signifikan, dapat ${w.selisihFokus}`);
  assert.match(jawabTanyaRitme(d, '2026-12-15'), /Cerah/);
});

uji('5. Sinkron dua arah dengan kunci Beranda Bento (mood, habit & fokus)', () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  localStorage.setItem('hara.beranda.bento.mood.v1', JSON.stringify({ '2026-12-10': 'tenang' }));
  localStorage.setItem('hara.beranda.bento.fokus.v1', JSON.stringify({ hari: '2026-12-15', menitHari: 45 }));

  const d = muatRitme();
  assert.equal(d.jurnalMood['2026-12-10']?.mood, 'tenang');

  simpanCheckInMood({ tanggal: '2026-12-15', mood: 'cerah', energi: 5, catatan: '=formula', tags: ['Karya'] });
  const habit = tambahHabit({ nama: 'Menulis', targetMingguan: 4 });
  toggleHabitTanggal(habit.id, '2026-12-15');
  toggleHariIstirahat('2026-12-14');

  const bentoMood = JSON.parse(localStorage.getItem('hara.beranda.bento.mood.v1'));
  assert.equal(bentoMood['2026-12-15'], 'cerah');
  const bentoHabit = JSON.parse(localStorage.getItem('hara.beranda.habit.v1'));
  assert.ok(bentoHabit.some(x => x.id === habit.id));

  const csv = eksporRitmeCsv(muatRitme());
  assert.ok(csv.includes("'=formula"));
  assert.ok(renderRitme().includes('rt-mood-grid') && renderRitme().includes('rt-heat-svg'));
});

console.log(`Ritme Harian: ${lolos}/${lolos} lulus.`);
process.exit(0);
