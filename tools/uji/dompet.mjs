/* Uji menyeluruh: Dompet Pribadi & Pelacak Langganan (logika, OCR, CSV aman, AES-GCM, Kalender, DOM). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
const V = (fs.readFileSync('docs/dompet/simpan.js', 'utf8').match(/\?v=(\d+)/)?.[1]) || '';
const q = V ? `?v=${V}` : '';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLCanvasElement = dom.window.HTMLCanvasElement;

const {
  uraiInputCepat, formatNominal, totalLanggananBulanan, daftarLanggananMendatang,
  hitungRingkasanBulan, seriArusKasHarian, ekstrakStrukDariTeks, jawabTanyaDompet,
  eksporTransaksiCsv, imporTransaksiCsv, bangunAcaraLangganan, tambahSiklusTanggal,
  dataDompetAwal,
} = await import(`../../docs/dompet/logika.js${q}`);
const {
  muatDompet, simpanDompet, aktifkanKunciDompet, bukaKunciDompet, kunciUlangDompet,
  nonaktifkanKunciDompet, apakahDompetTerkunci, apakahDompetTerenkripsi,
  tambahTransaksi, hapusTransaksi, urungkanAksiDompet, tambahLangganan, bayarLangganan,
  sinkronLanggananKeKalender, resetCacheDompetUntukUji,
} = await import(`../../docs/dompet/simpan.js${q}`);
const { renderDompet } = await import(`../../docs/dompet/layar.js${q}`);
const { state } = await import(`../../docs/core/store.js${q}`);
const { normalisasiAcara } = await import(`../../docs/notes/kalender-acara-murni.js${q}`);

let lolos = 0;
async function uji(nama, fn) {
  await fn();
  lolos++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Dompet Pribadi & Pelacak Langganan ===');

await uji('1. Parser input kilat: kopi 25rb, gaji +5jt, listrik kemarin, netflix /bulan', () => {
  const kopi = uraiInputCepat('kopi 25rb', '2026-12-15');
  assert.equal(kopi.tipe, 'keluar');
  assert.equal(kopi.nominal, 25000);
  assert.equal(kopi.kategori, 'makanan');
  assert.equal(kopi.tanggal, '2026-12-15');
  assert.equal(kopi.langganan, false);

  const gaji = uraiInputCepat('gaji +5jt', '2026-12-15');
  assert.equal(gaji.tipe, 'masuk');
  assert.equal(gaji.nominal, 5000000);
  assert.equal(gaji.kategori, 'gaji');

  const listrik = uraiInputCepat('listrik 350.000 kemarin', '2026-12-15');
  assert.equal(listrik.nominal, 350000);
  assert.equal(listrik.kategori, 'tagihan');
  assert.equal(listrik.tanggal, '2026-12-14');

  const netflix = uraiInputCepat('netflix 54k /bulan', '2026-12-15');
  assert.equal(netflix.langganan, true);
  assert.equal(netflix.siklus, 'bulanan');
  assert.equal(netflix.nominal, 54000);
  assert.equal(netflix.kategori, 'hiburan');

  assert.equal(uraiInputCepat('tanpa angka'), null);
});

await uji('2. Format multi-mata uang & mode privasi menyamarkan nominal', () => {
  assert.match(formatNominal(1250000, 'IDR', false), /Rp.*1\.250\.000/);
  assert.equal(formatNominal(1250000, 'IDR', true), 'Rp •••••');
  assert.equal(formatNominal(19.5, 'USD', false), '$19.50');
  assert.equal(formatNominal(1500, 'JPY', false), '¥1,500');
});

await uji('3. Perhitungan jatuh tempo, siklus tahunan/kabisat & acara kalender kompatibel', () => {
  assert.equal(tambahSiklusTanggal('2026-01-31', 'bulanan'), '2026-02-28');
  assert.equal(tambahSiklusTanggal('2026-12-15', 'mingguan'), '2026-12-22');
  const subs = [
    { id: 's1', nama: 'Spotify', nominal: 60000, siklus: 'bulanan', kategori: 'hiburan', jatuhTempo: '2026-12-17', aktif: true },
    { id: 's2', nama: 'Cloud', nominal: 120000, siklus: 'tahunan', kategori: 'tagihan', jatuhTempo: '2027-01-01', aktif: true },
    { id: 's3', nama: 'Gym', nominal: 300000, siklus: 'bulanan', kategori: 'kesehatan', jatuhTempo: '2026-12-16', aktif: false },
  ];
  assert.equal(totalLanggananBulanan(subs), 70000);
  const mend = daftarLanggananMendatang(subs, '2026-12-15', 7);
  assert.equal(mend.length, 1);
  assert.equal(mend[0].mendesak, true);
  assert.equal(mend[0].sisaHari, 2);

  const acara = normalisasiAcara(bangunAcaraLangganan(subs[0], 'IDR', 'UTC'));
  assert.ok(acara && acara.id === 'dompet-sub-s1' && acara.sepanjangHari === true);
});

await uji('4. Ringkasan bulanan, MoM delta, seri arus kas & tanya jawab lokal Asisten', () => {
  const d = dataDompetAwal();
  d.anggaranTotal = 1000000;
  d.anggaranKategori.makanan = 200000;
  d.transaksi = [
    { id: '1', tipe: 'masuk', nominal: 5000000, kategori: 'gaji', judul: 'Gaji', tanggal: '2026-12-01', catatan: '', dibuat: 1, diubah: 1 },
    { id: '2', tipe: 'keluar', nominal: 220000, kategori: 'makanan', judul: 'Groceries', tanggal: '2026-12-05', catatan: '', dibuat: 2, diubah: 2 },
    { id: '3', tipe: 'keluar', nominal: 100000, kategori: 'transport', judul: 'Bensin', tanggal: '2026-11-10', catatan: '', dibuat: 3, diubah: 3 },
  ];
  const ring = hitungRingkasanBulan(d, '2026-12');
  assert.equal(ring.saldo, 4780000);
  assert.equal(ring.deltaKeluarPersen, 120);
  assert.equal(ring.topKategori.id, 'makanan');
  assert.equal(ring.topKategori.statusBatas, 'lebih');
  assert.equal(seriArusKasHarian(d, '2026-12').length, 31);
  assert.match(jawabTanyaDompet('bulan ini paling boros di kategori apa?', d, '2026-12-15'), /Makanan/);
  assert.match(jawabTanyaDompet('sisa anggaran berapa?', d, '2026-12-15'), /780/);
});

await uji('5. Ekstraktor struk OCR lokal membaca merchant, total & tanggal', () => {
  const teks = `KOPI KENANGAN\nTgl: 14/12/2026\nAmericano 22.000\nCroissant 28.000\nSUBTOTAL 50.000\nGRAND TOTAL Rp 55.000\nTerima kasih`;
  const h = ekstrakStrukDariTeks(teks, '2026-12-15');
  assert.equal(h.nominal, 55000);
  assert.equal(h.tanggal, '2026-12-14');
  assert.equal(h.kategori, 'makanan');
  assert.match(h.judul, /KOPI/i);
});

await uji('6. Ekspor & impor CSV aman dari formula injection Excel', () => {
  const d = dataDompetAwal();
  d.transaksi = [
    { id: 'a', tipe: 'keluar', nominal: 15000, kategori: 'makanan', judul: '=SUM(A1:A2)', tanggal: '2026-12-15', catatan: 'Kopi, "panas"', dibuat: 1, diubah: 1 },
  ];
  const csv = eksporTransaksiCsv(d);
  assert.ok(csv.includes("'=SUM(A1:A2)"));
  const impor = imporTransaksiCsv(csv);
  assert.equal(impor.length, 1);
  assert.equal(impor[0].nominal, 15000);
  assert.equal(impor[0].judul, '=SUM(A1:A2)');
  assert.equal(impor[0].catatan, 'Kopi, "panas"');
});

await uji('7. Undo, bayar langganan & sinkron non-destruktif ke Kalender Hara', async () => {
  localStorage.clear();
  resetCacheDompetUntukUji();
  state.acaraKalender = [{ id: 'user-event-1', judul: 'Meeting', sepanjangHari: true, tanggalMulai: '2026-12-20', tanggalAkhir: '2026-12-20', kategori: 'work', zonaWaktu: 'UTC', dibuat: 1, diubah: 1 }];
  const tx = await tambahTransaksi({ tipe: 'keluar', nominal: 30000, kategori: 'makanan', judul: 'Bakso', tanggal: '2026-12-15' });
  await hapusTransaksi(tx.id);
  assert.equal(muatDompet().transaksi.length, 0);
  await urungkanAksiDompet();
  assert.equal(muatDompet().transaksi.length, 1);

  const sub = await tambahLangganan({ nama: 'iCloud', nominal: 15000, siklus: 'bulanan', kategori: 'tagihan', jatuhTempo: '2026-12-16' });
  const jml = await sinkronLanggananKeKalender();
  assert.equal(jml, 1);
  assert.ok(state.acaraKalender.some(a => a.id === 'user-event-1'));
  assert.ok(state.acaraKalender.some(a => a.id === `dompet-sub-${sub.id}`));
  // Sinkron ulang tidak menduplikasi
  await sinkronLanggananKeKalender();
  assert.equal(state.acaraKalender.filter(a => a.id.startsWith('dompet-sub-')).length, 1);

  const bayar = await bayarLangganan(sub.id, '2026-12-16');
  assert.equal(bayar.langganan.jatuhTempo, '2027-01-16');
  assert.equal(muatDompet().transaksi.length, 2);
});

await uji('8. Enkripsi nyata PBKDF2 + AES-GCM 256-bit (kunci, wipe plaintext, salah sandi ditolak, buka)', async () => {
  await aktifkanKunciDompet('RahasiaHara#2026');
  assert.equal(apakahDompetTerenkripsi(), true);
  assert.equal(localStorage.getItem('hara.v1.dompet'), null, 'Plaintext harus terhapus saat terenkripsi');
  kunciUlangDompet();
  assert.equal(apakahDompetTerkunci(), true);
  assert.match(renderDompet(), /Dompet Terkunci/);

  await assert.rejects(() => bukaKunciDompet('SandiSalah123!'));
  const terbuka = await bukaKunciDompet('RahasiaHara#2026');
  assert.equal(terbuka.transaksi.length, 2);
  const html = renderDompet();
  assert.ok(html.includes('dp-hero') && html.includes('dp-tabs') && html.includes('iCloud'));
  await nonaktifkanKunciDompet('RahasiaHara#2026');
  assert.equal(apakahDompetTerenkripsi(), false);
  await simpanDompet(dataDompetAwal());
});

console.log(`Dompet: ${lolos}/${lolos} lulus.`);
process.exit(0);
