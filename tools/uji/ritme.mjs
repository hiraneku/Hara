/* Uji menyeluruh: Ritme Harian (MVP + Batch 1: slot/ukur/hindari/arsip, multi check-in, kurva, Pattern Finder, heatmap 52w, Year in Pixels, Brankas AES-256 & Undo/Redo). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const simpanSrc = fs.readFileSync(new URL('../../docs/ritme/simpan.js', import.meta.url), 'utf8');
const matchV = simpanSrc.match(/logika\.js\?v=([0-9]+)/);
const q = matchV ? `?v=${matchV[1]}` : '';

const {
  hitungStreakManusiawi, bangunHeatmapRitme, hitungWawasanRitme, jawabTanyaRitme,
  eksporRitmeCsv, dataRitmeAwal, infoMood, geserTanggalISO,
  seriKurvaMoodEnergi, hitungKorelasiTag, bangunYearInPixels, habitDijadwalkanPada,
  pilihPromptRefleksi, deteksiModeLembut, saranAdaptifHabit,
  saringRiwayatRitme, ambilOnThisDay, hitungMilestonesRitme, hitungWeeklyReview,
  hitungKorelasiLintasModul, eksporRingkasanMingguanMd, uraiCheckInCepat, imporRitmeDariCsv,
} = await import(`../../docs/ritme/logika.js${q}`);
const {
  muatRitme, simpanCheckInMood, toggleHabitTanggal, ubahProgresHabit,
  toggleHariIstirahat, tambahHabit, arsipHabit, tambahTagKustom,
  aktifkanKunciRitme, bukaKunciRitme, kunciUlangRitme, gantiFrasaKunciRitme,
  eksporCadanganRitmeTerenkripsi, pulihkanCadanganRitme,
  urungkanAksiRitme, ulangiAksiRitme, ringkasRitmeUntukBerandaBento,
  imporEntriMoodBatch, resetCacheRitmeUntukUji,
} = await import(`../../docs/ritme/simpan.js${q}`);
const { renderRitme } = await import(`../../docs/ritme/layar.js${q}`);

let lolos = 0;
async function uji(nama, fn) {
  await fn();
  lolos++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Ritme Harian ===');

await uji('1. Streak manusiawi target harian melewati Hari Istirahat tanpa putus', () => {
  const h = { id: 'h1', nama: 'Jalan pagi', targetMingguan: 7, riwayat: ['2026-12-12', '2026-12-13', '2026-12-15'] };
  assert.equal(hitungStreakManusiawi(h, [], '2026-12-15').nilai, 1);
  assert.equal(hitungStreakManusiawi(h, ['2026-12-14'], '2026-12-15').nilai, 3);
});

await uji('2. Target fleksibel mingguan (3x/minggu) menghitung streak dalam satuan minggu', () => {
  const h = {
    id: 'h2', nama: 'Olahraga', targetMingguan: 3,
    riwayat: ['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08', '2026-12-10', '2026-12-12', '2026-12-14', '2026-12-15'],
  };
  const s = hitungStreakManusiawi(h, [], '2026-12-15');
  assert.equal(s.satuan, 'minggu');
  assert.equal(s.nilai, 2);
});

await uji('3. Heatmap 26 minggu menandai level aktivitas & hari istirahat', () => {
  const d = dataRitmeAwal();
  d.hariIstirahat = ['2026-12-14'];
  d.habits[0].riwayat = ['2026-12-15'];
  const sel = bangunHeatmapRitme(d, '2026-12-15', 26);
  assert.equal(sel.length, 26 * 7);
  assert.equal(sel.find(c => c.tanggal === '2026-12-14').level, -1);
  assert.ok(sel.find(c => c.tanggal === '2026-12-15').level >= 1);
});

await uji('4. Korelasi lokal Fokus >= 25 menit vs tanpa fokus & Asisten summary', () => {
  const d = dataRitmeAwal();
  d.jurnalMood = {
    '2026-12-15': { tanggal: '2026-12-15', mood: 'cerah', energi: 5, catatan: '', tags: [], fokusMenit: 50, waktu: 1 },
    '2026-12-14': { tanggal: '2026-12-14', mood: 'tenang', energi: 4, catatan: '', tags: [], fokusMenit: 30, waktu: 1 },
    '2026-12-13': { tanggal: '2026-12-13', mood: 'lelah', energi: 2, catatan: '', tags: [], fokusMenit: 0, waktu: 1 },
    '2026-12-12': { tanggal: '2026-12-12', mood: 'biasa', energi: 3, catatan: '', tags: [], fokusMenit: 0, waktu: 1 },
  };
  const w = hitungWawasanRitme(d, '2026-12-15', 30);
  assert.ok(w.selisihFokus > 1.5);
  assert.match(jawabTanyaRitme(d, '2026-12-15'), /Cerah/);
});

await uji('5. Sinkron dua arah dengan kunci Beranda Bento (mood, habit & fokus)', () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  localStorage.setItem('hara.beranda.bento.mood.v1', JSON.stringify({ '2026-12-10': 'tenang' }));
  localStorage.setItem('hara.beranda.bento.fokus.v1', JSON.stringify({ hari: '2026-12-15', menitHari: 45 }));

  const d = muatRitme();
  assert.equal(d.jurnalMood['2026-12-10']?.mood, 'tenang');

  simpanCheckInMood({ tanggal: '2026-12-15', slot: 'malam', mood: 'cerah', energi: 5, catatan: '=formula', tags: ['Karya'] });
  const habit = tambahHabit({ nama: 'Menulis', targetMingguan: 4 });
  toggleHabitTanggal(habit.id, '2026-12-15');
  toggleHariIstirahat('2026-12-14');

  assert.equal(JSON.parse(localStorage.getItem('hara.beranda.bento.mood.v1'))['2026-12-15'], 'cerah');
  assert.ok(JSON.parse(localStorage.getItem('hara.beranda.habit.v1')).some(x => x.id === habit.id));
  assert.ok(eksporRitmeCsv(muatRitme()).includes("'=formula"));
  assert.ok(renderRitme().includes('rt-mood-grid') && renderRitme().includes('rt-heat-svg'));
});

await uji('6. Batch 1: Tipe ukur (+1/-1), hindari, jadwal hari spesifik & arsip', () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  const hUkur = tambahHabit({ nama: 'Air', slot: 'pagi', tipe: 'ukur', targetUkur: 2, satuan: 'gelas', hariAktif: [2] }); // Selasa
  assert.equal(habitDijadwalkanPada(hUkur, '2026-12-15'), true); // 15 Des 2026 = Selasa
  assert.equal(habitDijadwalkanPada(hUkur, '2026-12-16'), false);
  ubahProgresHabit(hUkur.id, 1, '2026-12-15');
  assert.equal(muatRitme().habits.find(x => x.id === hUkur.id).riwayat.includes('2026-12-15'), false);
  ubahProgresHabit(hUkur.id, 1, '2026-12-15');
  assert.equal(muatRitme().habits.find(x => x.id === hUkur.id).riwayat.includes('2026-12-15'), true);
  arsipHabit(hUkur.id, true);
  assert.equal(muatRitme().habits.find(x => x.id === hUkur.id).arsip, true);
});

await uji('7. Batch 1: Multi check-in Pagi/Malam, Kurva, Tag Kustom & Pattern Finder', () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  tambahTagKustom('Kopi');
  simpanCheckInMood({ tanggal: '2026-12-15', slot: 'pagi', mood: 'fokus', energi: 4, tags: ['Kopi'] });
  simpanCheckInMood({ tanggal: '2026-12-15', slot: 'malam', mood: 'cerah', energi: 5, tags: ['Olahraga'] });
  assert.equal(muatRitme().jurnalMood['2026-12-15'].checkins.length, 2);
  simpanCheckInMood({ tanggal: '2026-12-14', slot: 'malam', mood: 'cerah', energi: 5, tags: ['Olahraga'] });
  simpanCheckInMood({ tanggal: '2026-12-13', slot: 'malam', mood: 'lelah', energi: 2, tags: ['Lembur'] });
  const pola = hitungKorelasiTag(muatRitme(), infoMood, '2026-12-15', geserTanggalISO, 30);
  assert.ok(pola.some(p => p.tag === 'Olahraga' && p.deltaMood > 1));
  const kurva = seriKurvaMoodEnergi(muatRitme(), '2026-12-15', 7, geserTanggalISO, infoMood);
  assert.equal(kurva.length, 7);
});

await uji('8. Batch 1: Heatmap 52w terfilter & Year in Pixels (12×31)', () => {
  const d = dataRitmeAwal();
  d.habits[0].riwayat = ['2026-12-15'];
  const sel52 = bangunHeatmapRitme(d, '2026-12-15', 52, d.habits[0].id);
  assert.equal(sel52.length, 52 * 7);
  const yip = bangunYearInPixels(d, 2026);
  assert.equal(yip.bulan.length, 12);
  assert.equal(yip.bulan[1].sel.filter(x => x.ada).length, 28);
});

await uji('9. Batch 1: Brankas AES-256 (kunci, ganti frasa, cadangan terenkripsi) & Undo/Redo', async () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  tambahHabit({ nama: 'A' });
  tambahHabit({ nama: 'B' });
  const awalLen = muatRitme().habits.length;
  urungkanAksiRitme();
  assert.equal(muatRitme().habits.length, awalLen - 1);
  ulangiAksiRitme();
  assert.equal(muatRitme().habits.length, awalLen);

  await aktifkanKunciRitme('RitmeKunci#1');
  assert.equal(localStorage.getItem('hara.v1.ritme'), null);
  await gantiFrasaKunciRitme('RitmeKunci#1', 'RitmeBaru#2');
  kunciUlangRitme();
  await assert.rejects(() => bukaKunciRitme('RitmeKunci#1'));
  await bukaKunciRitme('RitmeBaru#2');
  const pkg = await eksporCadanganRitmeTerenkripsi('BackupRitme#9');
  localStorage.clear();
  resetCacheRitmeUntukUji();
  await assert.rejects(() => pulihkanCadanganRitme(pkg, 'Salah1234'));
  const pulih = await pulihkanCadanganRitme(pkg, 'BackupRitme#9');
  assert.equal(pulih.habits.length, awalLen);
});

await uji('10. Batch 2: Prompt refleksi, Mode Lembut & Target Adaptif', () => {
  assert.ok(pilihPromptRefleksi('lelah', 'malam').length > 10);
  const d = dataRitmeAwal();
  d.jurnalMood = {
    '2026-12-15': { tanggal: '2026-12-15', mood: 'lelah', energi: 2, catatan: '', tags: [], waktu: 1 },
    '2026-12-14': { tanggal: '2026-12-14', mood: 'lelah', energi: 1, catatan: '', tags: [], waktu: 1 },
    '2026-12-13': { tanggal: '2026-12-13', mood: 'biasa', energi: 2, catatan: '', tags: [], waktu: 1 },
  };
  assert.equal(deteksiModeLembut(d, '2026-12-15', geserTanggalISO).aktif, true);
  // Habit konsisten 28 hari dengan target 4 -> saran naik ke 5
  const h = { id: 'h-up', nama: 'Baca', targetMingguan: 4, riwayat: Array.from({ length: 28 }, (_, i) => geserTanggalISO('2026-12-15', -i)) };
  d.habits = [h];
  const sr = saranAdaptifHabit(d, '2026-12-15', geserTanggalISO);
  assert.equal(sr[0].arah, 'naik');
  assert.equal(sr[0].targetBaru, 5);
});

await uji('11. Batch 2: Syukur 3 baris, Filter Riwayat & On This Day', () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  simpanCheckInMood({ tanggal: '2026-12-15', slot: 'malam', mood: 'cerah', energi: 5, catatan: 'Pagi hangat', syukur: ['Kopi enak', 'Tidur cukup'] });
  simpanCheckInMood({ tanggal: '2026-12-08', slot: 'malam', mood: 'tenang', energi: 4, catatan: 'Minggu lalu damai' });
  const d = muatRitme();
  assert.equal(saringRiwayatRitme(d, { cari: 'kopi' }).length, 1);
  assert.equal(saringRiwayatRitme(d, { mood: 'tenang' })[0], '2026-12-08');
  assert.equal(ambilOnThisDay(d, '2026-12-15', geserTanggalISO)[0].tanggal, '2026-12-08');
});

await uji('12. Batch 2: Milestones Lembut & Weekly Review delta', () => {
  const d = dataRitmeAwal();
  d.jurnalMood = {
    '2026-12-15': { tanggal: '2026-12-15', mood: 'cerah', energi: 5, syukur: ['A'], tags: [], waktu: 1 },
    '2026-12-08': { tanggal: '2026-12-08', mood: 'biasa', energi: 3, tags: [], waktu: 1 },
  };
  const ms = hitungMilestonesRitme(d);
  assert.equal(ms.find(x => x.id === 'ci-1').capai, true);
  assert.equal(ms.find(x => x.id === 'ci-30').capai, false);
  const wr = hitungWeeklyReview(d, '2026-12-15', geserTanggalISO, infoMood);
  assert.equal(wr.deltaEnergi, 2);
});

await uji('13. Batch 3: Korelasi Lintas Modul (menghormati kunci AES-256 Dompet)', () => {
  const d = dataRitmeAwal();
  d.jurnalMood = {
    '2026-12-15': { tanggal: '2026-12-15', mood: 'cerah', energi: 5, fokusMenit: 40, tags: [], waktu: 1 },
    '2026-12-14': { tanggal: '2026-12-14', mood: 'lelah', energi: 2, fokusMenit: 0, tags: [], waktu: 1 },
  };
  const dp = { mataUang: 'IDR', transaksi: [{ tipe: 'keluar', tanggal: '2026-12-15', nominal: 100000 }] };
  const notes = [{ blocks: [{ type: 'todo', meta: { checked: true, done: Date.parse('2026-12-15T10:00:00Z') } }] }];
  const lock = hitungKorelasiLintasModul(d, { dompetTerkunci: true, dompetData: dp, notes, hariIniISO: '2026-12-15', fnGeser: geserTanggalISO, fnInfoMood: infoMood });
  assert.equal(lock.dompetBedaMood, null);
  const open = hitungKorelasiLintasModul(d, { dompetTerkunci: false, dompetData: dp, notes, hariIniISO: '2026-12-15', fnGeser: geserTanggalISO, fnInfoMood: infoMood });
  assert.equal(open.dompetBedaMood, 3);
  assert.equal(open.tugasTinggiEnergi, 1);

  const dpUsd = { mataUang: 'USD', transaksi: [{ tipe: 'keluar', tanggal: '2026-12-15', nominal: 25 }] };
  const openUsd = hitungKorelasiLintasModul(d, { dompetTerkunci: false, dompetData: dpUsd, notes, hariIniISO: '2026-12-15', fnGeser: geserTanggalISO, fnInfoMood: infoMood });
  assert.equal(openUsd.dompetBedaMood, 3);
});

await uji('14. Batch 3: Widget Bento Ritme (+ quick ukur) & privasi saat terkunci', async () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  tambahHabit({ nama: 'Air', tipe: 'ukur', targetUkur: 8, satuan: 'gelas' });
  const r = ringkasRitmeUntukBerandaBento();
  assert.equal(r.ada, true);
  assert.equal(r.habitUkurCepat.satuan, 'gelas');
  const { catatPulse, rincianRitme, ubahHabitBento } = await import(`../../docs/home/bento-ritme.js${q}`);
  simpanCheckInMood({mood:'cerah',energi:3,catatan:'Rahasia',tags:['Tidur cukup']});
  const hari = catatPulse({mood:'tenang'}).tanggal;
  const entri = catatPulse({energi:5});
  assert.equal(entri.mood,'tenang');
  assert.equal(entri.energi,5);
  assert.equal(entri.catatan,'Rahasia');
  assert.deepEqual(entri.tags,['Tidur cukup']);
  assert.ok(!rincianRitme().includes('Rahasia'));
  const id = r.habitUkurCepat.id;
  assert.equal(ubahHabitBento(id,hari,1).progres[hari],1);
  toggleHariIstirahat(hari);
  assert.equal(ubahHabitBento(id,hari,1),undefined);
  toggleHariIstirahat(hari);
  await aktifkanKunciRitme('RitmeBento#1');
  assert.equal(localStorage.getItem('hara.beranda.bento.mood.v1'),null);
  assert.equal(localStorage.getItem('hara.beranda.habit.v1'),null);
  kunciUlangRitme();
  assert.equal(rincianRitme(),'');
  assert.equal(catatPulse({mood:'cerah'}),null);
  const rLock = ringkasRitmeUntukBerandaBento();
  assert.equal(rLock.terkunci, true);
  assert.equal(rLock.habitUkurCepat, null);
});

await uji('15. Batch 3: uraiCheckInCepat & Markdown Weekly Summary', () => {
  const p = uraiCheckInCepat('cerah 5 habis olahraga pagi');
  assert.equal(p.mood, 'cerah');
  assert.equal(p.energi, 5);
  const d = dataRitmeAwal();
  d.jurnalMood = { '2026-12-15': { tanggal: '2026-12-15', mood: 'cerah', energi: 5, catatan: 'Mantap', tags: [], waktu: 1 } };
  const md = eksporRingkasanMingguanMd(d, '2026-12-15', geserTanggalISO, infoMood);
  assert.match(md, /Ringkasan Ritme Mingguan/);
  assert.match(md, /Mantap/);
});

await uji('16. Batch 3: Round-trip Impor CSV Ritme (formula-safe)', () => {
  localStorage.clear();
  resetCacheRitmeUntukUji();
  const csv = 'tanggal,mood,energi,tags,fokusMenit,catatan\n2026-12-15,cerah,5,Olahraga;Karya,30,"\'=aman"';
  const rows = imporRitmeDariCsv(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].catatan, '=aman');
  assert.equal(imporEntriMoodBatch(rows), 1);
  assert.equal(muatRitme().jurnalMood['2026-12-15'].mood, 'cerah');
});

console.log(`Ritme Harian: ${lolos}/${lolos} lulus.`);
process.exit(0);
