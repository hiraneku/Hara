/* Uji otomatis Calculator Suite Hara (pure-JS math engine, khusus, konverter, simpan, kontrak router & otak instan). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', {
  url: 'https://hiraneku.github.io/Hara/',
  pretendToBeVisual: true,
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.CustomEvent = dom.window.CustomEvent;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });

const layarSrc0 = fs.readFileSync('docs/kalkulator/layar.js', 'utf8');
const verTag = (layarSrc0.match(/\?v=(\d+)/) || [])[1] || '';
const qv = verTag ? `?v=${verTag}` : '';

const { hitungEkspresi, rapikanPresisi, formatAngka } = await import(`../../docs/kalkulator/mesin.js${qv}`);
const {
  hitungPersentase, hitungDiskon, hitungTip, hitungSplitBill,
  hitungSelisihTanggal, tambahKurangTanggal, hitungUsia,
  hitungPinjaman, hitungBungaSederhana, hitungBungaMajemukPro,
  hitungBbm, hitungBmi, hitungRasio, hitungIpk,
} = await import(`../../docs/kalkulator/khusus.js${qv}`);
const { KATEGORI_KONVERTER, konversiDariSatuan, cariSatuan } = await import(`../../docs/kalkulator/konverter.js${qv}`);
const {
  resetCacheKalkulatorUntukUji, catatRiwayatKalkulator, beriLabelRiwayat,
  operasiMemori, muatStateKalkulator, toggleFavoritUnit, ubahKursOffline,
  simpanSnapshotKalkulator,
} = await import(`../../docs/kalkulator/simpan.js${qv}`);
const { renderKalkulator, pasangEventKalkulator } = await import(`../../docs/kalkulator/layar.js${qv}`);
const { analisisIntent } = await import(`../../docs/asisten/otak-instan.js${qv}`);

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus++;
  console.log(`  PASS: ${nama}`);
}

await uji('1. mesin.js: presisi floating-point, smart %, implicit mult & prioritas operator', () => {
  assert.equal(rapikanPresisi(0.1 + 0.2), 0.3);
  assert.equal(hitungEkspresi('0.1 + 0.2').nilai, 0.3);
  assert.equal(hitungEkspresi('100 + 10%').nilai, 110);
  assert.equal(hitungEkspresi('200 - 25%').nilai, 150);
  assert.equal(hitungEkspresi('2(3+4)').nilai, 14);
  assert.equal(hitungEkspresi('2 + 3 × 4').nilai, 14);
  assert.ok(Math.abs(hitungEkspresi('3π').nilai - 3 * Math.PI) < 1e-9);
  assert.equal(formatAngka(1234567.5), '1.234.567,5');
});

await uji('2. mesin.js: scientific DEG/RAD, inverse, log/ln, root, faktorial & error domain', () => {
  assert.ok(Math.abs(hitungEkspresi('sin(30)', { sudut: 'deg' }).nilai - 0.5) < 1e-9);
  assert.ok(Math.abs(hitungEkspresi('asin(0.5)', { sudut: 'deg' }).nilai - 30) < 1e-6);
  assert.ok(Math.abs(hitungEkspresi('sin(π/6)', { sudut: 'rad' }).nilai - 0.5) < 1e-9);
  assert.equal(hitungEkspresi('log(1000)').nilai, 3);
  assert.ok(Math.abs(hitungEkspresi('ln(e)').nilai - 1) < 1e-9);
  assert.equal(hitungEkspresi('sqrt(81)').nilai, 9);
  assert.equal(hitungEkspresi('cbrt(27)').nilai, 3);
  assert.equal(hitungEkspresi('5!').nilai, 120);
  assert.equal(hitungEkspresi('2^3^2').nilai, 512);
  assert.equal(hitungEkspresi('10 / 0').ok, false);
  assert.equal(hitungEkspresi('sqrt(-4)').ok, false);
  assert.equal(hitungEkspresi('(-1)!').ok, false);
});

await uji('3. khusus.js: persen, diskon bertingkat + PPN, tip & Split Bill rata/custom + WA', () => {
  assert.equal(hitungPersentase({ mode: 'dari', a: 15, b: 200 }).hasil, 30);
  assert.equal(hitungPersentase({ mode: 'ubah', a: 100, b: 125 }).hasil, 25);
  const disk = hitungDiskon({ hargaAwal: 100000, diskon1: 50, diskon2: 20, ppnPersen: 11 });
  assert.equal(disk.setelahDiskon, 40000);
  assert.equal(disk.diskonEfektif, 60);
  assert.equal(disk.totalAkhir, 44400);

  const tip = hitungTip({ tagihan: 100000, tipPersen: 10, pajakPersen: 11, orang: 2 });
  assert.equal(tip.total, 121000);
  assert.equal(tip.perOrang, 60500);

  const sp = hitungSplitBill({ judul: 'Kopi', subtotal: 100000, orang: 3, pajakPersen: 11, pembulatanRp: 500 });
  assert.equal(sp.perOrang, 37000);
  assert.match(sp.teksWa, /\*Kopi\*/);

  const spC = hitungSplitBill({ judul: 'Dinner', pajakPersen: 10, pembulatanRp: 1000, rincianOrang: [{ nama: 'A', nominal: 50000 }, { nama: 'B', nominal: 80000 }] });
  assert.equal(spC.mode, 'custom');
  assert.equal(spC.daftar[0].bayar, 55000);
  assert.equal(spC.daftar[1].bayar, 88000);
});

await uji('4. khusus.js: tanggal (hari kerja Sen-Jum), tambah tanggal & usia', () => {
  const s = hitungSelisihTanggal('2026-12-14', '2026-12-20'); /* Sen s.d. Min */
  assert.equal(s.ok, true);
  assert.equal(s.totalHari, 6);
  assert.equal(s.hariKerja, 5);
  assert.equal(tambahKurangTanggal('2026-12-15', { hari: 10 }).tanggal, '2026-12-25');
  const u = hitungUsia('2000-01-01', '2026-12-15');
  assert.equal(u.ok, true);
  assert.equal(u.tahun, 26);
  assert.ok(u.menujuUltah >= 0 && u.menujuUltah <= 366);
});

await uji('5. khusus.js: pinjaman (anuitas & flat), bunga sederhana/majemuk, BBM/BMI/rasio/IPK', () => {
  const an = hitungPinjaman({ pokok: 12000000, bungaTahunan: 12, tenorBulan: 12, metode: 'anuitas' });
  assert.equal(an.jadwal.length, 12);
  assert.ok(an.cicilanBulanan > 1066000 && an.cicilanBulanan < 1067000);
  assert.equal(an.jadwal[11].sisa, 0);

  const fl = hitungPinjaman({ pokok: 12000000, bungaTahunan: 12, tenorBulan: 12, metode: 'flat' });
  assert.equal(fl.cicilanBulanan, 1120000);

  assert.equal(hitungBungaSederhana({ pokok: 1000000, bungaTahunan: 10, tahun: 2 }).akhir, 1200000);
  const bm0 = hitungBungaMajemukPro({ pokok: 1000000, bungaTahunan: 10, tahun: 2, setoranBulanan: 0 });
  assert.equal(bm0.ok, true);
  assert.equal(bm0.akhir, 1210000);
  const bm1 = hitungBungaMajemukPro({ pokok: 1000000, bungaTahunan: 6, tahun: 1, setoranBulanan: 100000 });
  assert.equal(bm1.ok, true);
  assert.ok(bm1.akhir > 2200000);

  assert.equal(hitungBbm({ jarakKm: 120, konsumsiKmPerL: 12, hargaPerL: 10000 }).biaya, 100000);
  assert.equal(hitungBmi({ beratKg: 65, tinggiCm: 170 }).kategori, 'Normal');
  assert.equal(hitungRasio({ a: 2, b: 3, nilaiBaruA: 10 }).nilaiBaruB, 15);
  const ipk = hitungIpk([{ nama: 'Algo', sks: 3, nilai: 'A' }, { nama: 'Basis Data', sks: 3, nilai: 'B' }]);
  assert.equal(ipk.ok, true);
  assert.equal(ipk.ipk, 3.5);
  assert.equal(ipk.totalSks, 6);
});

await uji('6. konverter.js: 12 kategori, suhu dua arah, Data SI vs IEC, mata uang offline & pencarian', () => {
  assert.ok(KATEGORI_KONVERTER.length >= 12);
  assert.equal(konversiDariSatuan('length', 'km', 1).m, 1000);
  assert.equal(konversiDariSatuan('temperature', 'c', 100).f, 212);
  assert.equal(konversiDariSatuan('temperature', 'f', 32).c, 0);
  assert.equal(konversiDariSatuan('data', 'mb', 1, { dataBase: 'si' }).kb, 1000);
  assert.equal(konversiDariSatuan('data', 'mb', 1, { dataBase: 'iec' }).kb, 1024);
  const fx = konversiDariSatuan('currency', 'USD', 10, { kursIdr: { IDR: 1, USD: 16000 } });
  assert.equal(fx.IDR, 160000);
  assert.ok(cariSatuan('inch').some(x => x.unitId === 'in'));
});

await uji('7. simpan.js: tape history, label, memori, favorit, kurs & snapshot persist', () => {
  resetCacheKalkulatorUntukUji();
  const it = catatRiwayatKalkulator({ ekspresi: '2+2', hasil: '4', nilai: 4 });
  beriLabelRiwayat(it.id, 'Belanja');
  operasiMemori('MS', 50);
  operasiMemori('M+', 25);
  toggleFavoritUnit('length:cm');
  ubahKursOffline('USD', 16500);
  simpanSnapshotKalkulator({ judul: 'KPR A', jenis: 'loan', ringkas: 'Rp3jt/bln' });

  const st = muatStateKalkulator();
  assert.equal(st.riwayat[0].label, 'Belanja');
  assert.equal(st.ans, 4);
  assert.equal(st.memori, 75);
  assert.ok(st.favoritUnit.includes('length:cm'));
  assert.equal(st.kursIdr.USD, 16500);
  assert.equal(st.snapshot.length, 1);
});

await uji('8. kontrak router string HTML, shortcut intent, Android Tile & bebas eval/prompt', () => {
  const layarSrc = fs.readFileSync('docs/kalkulator/layar.js', 'utf8');
  const mesinSrc = fs.readFileSync('docs/kalkulator/mesin.js', 'utf8');
  assert.match(layarSrc, /return\s+`<div class="kl-root" id="kl-root">/);
  assert.doesNotMatch(mesinSrc, /\beval\s*\(|new\s+Function\s*\(/);
  assert.doesNotMatch(layarSrc, /\b(?:window\.)?(?:prompt|confirm|alert)\s*\(/);

  const intent = analisisIntent('buka kalkulator');
  assert.equal(intent.tool, 'navigasi_buka');
  assert.equal(intent.args.layar, 'kalkulator');

  const manifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.match(manifest, /KalkulatorTileService/);
  assert.equal(fs.existsSync('android/app/src/main/java/id/hara/app/KalkulatorTileService.java'), true);
  assert.equal(fs.existsSync('android/app/src/main/res/drawable/ic_tile_kalkulator.xml'), true);

  const shortcuts = fs.readFileSync('android/app/src/main/res/xml/shortcuts.xml', 'utf8');
  const jmlShortcut = (shortcuts.match(/<shortcut\b/g) || []).length;
  assert.equal(jmlShortcut, 5, 'shortcuts.xml harus tetap 5/5 (jangan tambah shortcut ke-6)');

  /* Smoke test UI langsung di jsdom: render string HTML + klik tab + konverter live */
  const html = renderKalkulator();
  assert.equal(typeof html, 'string');
  assert.match(html, /^<div class="kl-root" id="kl-root">/);
  document.getElementById('root').innerHTML = html;
  pasangEventKalkulator();
  document.querySelector('[data-kl-tab="sci"]').click();
  assert.match(document.getElementById('kl-root').textContent, /DEG/);
  document.querySelector('[data-kl-tab="khusus"]').click();
  document.querySelector('[data-kl-sub="harian"]').click();
  assert.match(document.getElementById('kl-root').textContent, /IPK/);
  document.querySelector('[data-kl-tab="konverter"]').click();
  const inM = document.querySelector('[data-kl-unit="m"]');
  inM.value = '2';
  inM.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(document.querySelector('[data-kl-unit="cm"]').value, '200');
});

console.log(`\n✓ Calculator Suite: ${lulus} uji LULUS.`);
