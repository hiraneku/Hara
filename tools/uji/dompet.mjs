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

/* 22.12: fixture berkunci Desember 2026 di seluruh berkas — pin jam ke
   16 Des 2026 agar asersi relatif-hari-ini (ringkasan bulan berjalan,
   banner mendesak, tanggal tool) deterministik kapan pun suite jalan.
   Konstruktor berargumen & Date.parse tetap diteruskan apa adanya. */
const RealDate = Date;
const WAKTU_PIN = new RealDate('2026-12-16T10:00:00').getTime();
class DateTetap extends RealDate {
  constructor(...args) { super(...(args.length ? args : [WAKTU_PIN])); }
  static now() { return WAKTU_PIN; }
}
globalThis.Date = DateTetap;

const {
  uraiInputCepat, formatNominal, totalLanggananBulanan, daftarLanggananMendatang,
  hitungRingkasanBulan, seriArusKasHarian, ekstrakStrukDariTeks, jawabTanyaDompet,
  eksporTransaksiCsv, imporTransaksiCsv, bangunAcaraLangganan, tambahSiklusTanggal,
  dataDompetAwal, hitungSaldoAkun, rentangPeriode, kunciPeriodeDariTanggal,
  ambilChipFavorit, hitungSafeToSpend, deteksiWawasanCerdas, cariTransaksiDuplikat,
  infoKategori, hitungSavingsRate, hitungNoSpendPeriode, seriTrenBulanan,
  daftarTrialMendatang, hitungEvaluasiLangganan, hitungProgresTarget, ringkasUtangPiutang,
  konversiKeDasar, bangunPratinjauImporCsv, deteksiKategori, bangunRingkasanMarkdown,
} = await import(`../../docs/dompet/logika.js${q}`);
const {
  muatDompet, simpanDompet, aktifkanKunciDompet, bukaKunciDompet, kunciUlangDompet,
  nonaktifkanKunciDompet, gantiFrasaKunciDompet, eksporCadanganTerenkripsi,
  pulihkanCadanganJsonAtauTerenkripsi, apakahDompetTerkunci, apakahDompetTerenkripsi,
  tambahTransaksi, hapusTransaksi, urungkanAksiDompet, ulangiAksiDompet,
  tambahAkun, tambahLangganan, ubahLangganan, bayarLangganan,
  tambahKategoriKustom, tambahTargetTabungan, setorTargetTabungan,
  tambahUtangPiutang, bayarUtangPiutang,
  sinkronLanggananKeKalender, resetCacheDompetUntukUji,
  ringkasUntukBerandaBento, setWidgetBerandaDompet,
} = await import(`../../docs/dompet/simpan.js${q}`);
const {
  simpanStrukTx, muatStrukTx, hapusStrukTx, resetStrukMemUntukUji,
} = await import(`../../docs/dompet/struk-db.js${q}`);
const { jalankanTool } = await import(`../../docs/asisten/tools.js${q}`);
const { renderDompet, bukaPintasanDompet } = await import(`../../docs/dompet/layar.js${q}`);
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
  /* 22.12: nama langganan di tab Ringkasan hanya muncul lewat banner
     "mendesak" (jatuh tempo ≤3 hari dari hari ini) — jebakan tanggal.
     Tab Langganan me-list semua nama; pintasan resmi men-set tab aktif. */
  const dataTab = muatDompet();
  dataTab.pintasan = { ...(dataTab.pintasan || {}), tab: 'langganan' };
  await simpanDompet(dataTab);
  bukaPintasanDompet();
  const html = renderDompet();
  assert.ok(html.includes('dp-hero') && html.includes('dp-tabs') && html.includes('iCloud'));
  /* Kembalikan tab aktif ke Ringkasan — state tab modul persisten antar-kasus. */
  dataTab.pintasan = { ...(dataTab.pintasan || {}), tab: 'ringkasan' };
  await simpanDompet(dataTab);
  bukaPintasanDompet();
  renderDompet();
  await nonaktifkanKunciDompet('RahasiaHara#2026');
  assert.equal(apakahDompetTerenkripsi(), false);
  await simpanDompet(dataDompetAwal());
});

await uji('9. Batch 1: Multi-Kantong & Transfer tidak dihitung ganda sebagai income/expense', async () => {
  localStorage.clear();
  resetCacheDompetUntukUji();
  const d = muatDompet();
  d.akun[0].saldoAwal = 500000; // Tunai
  d.akun[1].saldoAwal = 1000000; // Bank
  await simpanDompet(d);
  await tambahAkun({ id: 'akun-qris', nama: 'GoPay', jenis: 'ewallet', saldoAwal: 0 });
  await tambahTransaksi({ tipe: 'transfer', nominal: 200000, akunId: 'akun-bank', akunTujuanId: 'akun-qris', judul: 'Top up', tanggal: '2026-12-15' });
  const saldo = hitungSaldoAkun(muatDompet());
  assert.equal(saldo.daftar.find(a => a.id === 'akun-bank').saldo, 800000);
  assert.equal(saldo.daftar.find(a => a.id === 'akun-qris').saldo, 200000);
  assert.equal(saldo.totalSaldo, 1500000);
  const ring = hitungRingkasanBulan(muatDompet(), '2026-12');
  assert.equal(ring.masuk, 0);
  assert.equal(ring.keluar, 0);
});

await uji('10. Batch 1: Siklus Gajian Kustom (25→24) & Safe-to-Spend Harian', () => {
  const per = rentangPeriode('2026-12', 25);
  assert.equal(per.mulai, '2026-11-25');
  assert.equal(per.akhir, '2026-12-24');
  assert.equal(kunciPeriodeDariTanggal('2026-11-26', 25), '2026-12');
  assert.equal(kunciPeriodeDariTanggal('2026-12-25', 25), '2027-01');

  const d = dataDompetAwal();
  d.hariGajian = 25;
  d.anggaranTotal = 3000000;
  d.transaksi = [
    { id: 'x1', tipe: 'keluar', nominal: 1000000, kategori: 'makanan', judul: 'Belanja', tanggal: '2026-11-28', catatan: '', dibuat: 1, diubah: 1 },
  ];
  d.langganan = [
    { id: 'sub1', nama: 'Wifi', nominal: 300000, siklus: 'bulanan', kategori: 'tagihan', jatuhTempo: '2026-12-20', aktif: true },
  ];
  const ring = hitungRingkasanBulan(d, '2026-12');
  assert.equal(ring.keluar, 1000000);
  const sts = hitungSafeToSpend(d, ring, per, '2026-12-15');
  // Sisa = 3jt - 1jt - 300rb = 1.7jt; sisa hari 15..24 = 10 hari -> 170rb/hari
  assert.equal(sts.tersedia, true);
  assert.equal(sts.sisaHari, 10);
  assert.equal(sts.perHari, 170000);
});

await uji('11. Batch 1: Chip Favorit, Bocor Halus, Anomali >=25% & Anti-Duplikat', () => {
  const d = dataDompetAwal();
  d.transaksi = [
    { id: '1', tipe: 'keluar', nominal: 20000, kategori: 'makanan', judul: 'Kopi', tanggal: '2026-12-15', catatan: '', dibuat: 1, diubah: 1 },
    { id: '2', tipe: 'keluar', nominal: 20000, kategori: 'makanan', judul: 'Kopi', tanggal: '2026-12-14', catatan: '', dibuat: 2, diubah: 2 },
    { id: '3', tipe: 'keluar', nominal: 15000, kategori: 'makanan', judul: 'Snack', tanggal: '2026-12-13', catatan: '', dibuat: 3, diubah: 3 },
    { id: '4', tipe: 'keluar', nominal: 12000, kategori: 'makanan', judul: 'Parkir', tanggal: '2026-12-12', catatan: '', dibuat: 4, diubah: 4 },
    { id: '5', tipe: 'keluar', nominal: 400000, kategori: 'tagihan', judul: 'Listrik', tanggal: '2026-12-10', catatan: '', dibuat: 5, diubah: 5 },
    { id: '6', tipe: 'keluar', nominal: 200000, kategori: 'tagihan', judul: 'Listrik', tanggal: '2026-11-10', catatan: '', dibuat: 6, diubah: 6 },
    { id: '7', tipe: 'keluar', nominal: 200000, kategori: 'tagihan', judul: 'Listrik', tanggal: '2026-10-10', catatan: '', dibuat: 7, diubah: 7 },
  ];
  const fav = ambilChipFavorit(d.transaksi, 3);
  assert.equal(fav[0].judul, 'Kopi');
  assert.equal(fav[0].hitung, 2);

  const per = rentangPeriode('2026-12', 1);
  const wawasan = deteksiWawasanCerdas(d, per, '2026-12-15', infoKategori);
  assert.ok(wawasan.some(w => w.jenis === 'bocor' && w.jumlah === 4));
  assert.ok(wawasan.some(w => w.jenis === 'anomali' && w.kategori === 'tagihan' && w.naikPersen === 100));

  const dup = cariTransaksiDuplikat(d.transaksi, { tipe: 'keluar', nominal: 20000, judul: 'kopi', tanggal: '2026-12-15' });
  assert.ok(dup && dup.id === '1');
});

await uji('12. Batch 1: Multi Undo/Redo, Ganti Frasa Sandi & Cadangan JSON Terenkripsi', async () => {
  localStorage.clear();
  resetCacheDompetUntukUji();
  await tambahTransaksi({ tipe: 'keluar', nominal: 10000, judul: 'A', tanggal: '2026-12-15' });
  await tambahTransaksi({ tipe: 'keluar', nominal: 20000, judul: 'B', tanggal: '2026-12-15' });
  assert.equal(muatDompet().transaksi.length, 2);
  await urungkanAksiDompet();
  assert.equal(muatDompet().transaksi.length, 1);
  await ulangiAksiDompet();
  assert.equal(muatDompet().transaksi.length, 2);

  await aktifkanKunciDompet('FrasaAwal#1');
  await gantiFrasaKunciDompet('FrasaAwal#1', 'FrasaBaru#2');
  kunciUlangDompet();
  await assert.rejects(() => bukaKunciDompet('FrasaAwal#1'));
  await bukaKunciDompet('FrasaBaru#2');

  const paketEnc = await eksporCadanganTerenkripsi('BackupRahasia#9');
  localStorage.clear();
  resetCacheDompetUntukUji();
  await assert.rejects(() => pulihkanCadanganJsonAtauTerenkripsi(paketEnc, 'Salah1234'));
  const pulih = await pulihkanCadanganJsonAtauTerenkripsi(paketEnc, 'BackupRahasia#9');
  assert.equal(pulih.transaksi.length, 2);
  assert.ok(renderDompet().includes('dp-accounts') && renderDompet().includes('dp-fav-row'));
});

await uji('13. Batch 2: Kategori Kustom, #tag di input cepat & roundtrip CSV kolom tag', async () => {
  localStorage.clear();
  resetCacheDompetUntukUji();
  const kk = await tambahKategoriKustom({ label: 'Hobi Kopi', tipe: 'keluar', warna: '#6A5B9A', ikon: 'i-star' });
  assert.ok(kk && kk.id.startsWith('k-'));
  const parsed = uraiInputCepat('manual brew 45rb #liburan #bandung', '2026-12-15');
  assert.deepEqual(parsed.tags, ['liburan', 'bandung']);
  assert.equal(parsed.judul, 'Manual brew');
  await tambahTransaksi({ ...parsed, kategori: kk.id });
  const ring = hitungRingkasanBulan(muatDompet(), '2026-12');
  assert.equal(ring.topKategori.label, 'Hobi Kopi');
  const csv = eksporTransaksiCsv(muatDompet());
  assert.ok(csv.includes('tag') && csv.includes('liburan bandung'));
  const imp = imporTransaksiCsv(csv);
  assert.deepEqual(imp[0].tags, ['liburan', 'bandung']);
});

await uji('14. Batch 2: Kalender No-Spend Day, Tren 6 Bulan & Savings Rate', () => {
  const d = dataDompetAwal();
  d.transaksi = [
    { id: 't1', tipe: 'masuk', nominal: 5000000, kategori: 'gaji', judul: 'Gaji', tanggal: '2026-12-01', catatan: '', dibuat: 1, diubah: 1 },
    { id: 't2', tipe: 'keluar', nominal: 1000000, kategori: 'makanan', judul: 'Makan', tanggal: '2026-12-02', catatan: '', dibuat: 2, diubah: 2 },
  ];
  assert.equal(hitungSavingsRate(5000000, 1000000), 80);
  const per = rentangPeriode('2026-12', 1);
  const ns = hitungNoSpendPeriode(d.transaksi, per, '2026-12-05');
  assert.equal(ns.totalNoSpend, 4); // tgl 1, 3, 4, 5 tanpa keluar
  assert.equal(ns.streakTerbaik, 3); // tgl 3, 4, 5
  const tren = seriTrenBulanan(d, '2026-12', 6, hitungRingkasanBulan);
  assert.equal(tren.length, 6);
  assert.equal(tren[5].savingsRate, 80);
});

await uji('15. Batch 2: Evaluasi Langganan, Trial H-1, Riwayat Harga, Target & Utang/Piutang', async () => {
  localStorage.clear();
  resetCacheDompetUntukUji();
  const s = await tambahLangganan({ nama: 'StreamX', nominal: 50000, siklus: 'bulanan', sifat: 'opsional', ujiCobaAkhir: '2026-12-16', jatuhTempo: '2026-12-16' });
  await ubahLangganan(s.id, { nominal: 75000 });
  const sub = muatDompet().langganan[0];
  assert.equal(sub.riwayatHarga.length, 2);
  assert.equal(sub.riwayatHarga[0].nominal, 50000);
  assert.equal(sub.riwayatHarga[1].nominal, 75000);
  const trial = daftarTrialMendatang(muatDompet().langganan, '2026-12-15');
  assert.equal(trial.length, 1);
  assert.equal(trial[0].kritis, true);
  const ev = hitungEvaluasiLangganan(muatDompet().langganan);
  assert.equal(ev.hematTahunanOpsional, 900000);

  const g = await tambahTargetTabungan({ nama: 'Liburan', target: 1200000, terkumpul: 200000, tenggat: '2027-02-13', akunId: 'akun-tabungan' });
  const p = hitungProgresTarget(g, '2026-12-15');
  assert.equal(p.sisa, 1000000);
  assert.ok(p.wajibPerBulan > 400000);
  await setorTargetTabungan(g.id, 300000, 'akun-bank', '2026-12-15');
  assert.equal(muatDompet().targetTabungan[0].terkumpul, 500000);
  assert.ok(muatDompet().transaksi.some(t => t.tipe === 'transfer' && t.nominal === 300000));

  const u = await tambahUtangPiutang({ jenis: 'utang', nama: 'Laptop', pihak: 'Toko', nominalTotal: 1000000, cicilanPerBulan: 500000 });
  await bayarUtangPiutang(u.id, 500000, 'akun-bank', '2026-12-15');
  assert.equal(ringkasUtangPiutang(muatDompet().utangPiutang).sisaUtang, 500000);
  await bayarUtangPiutang(u.id, 500000, 'akun-bank', '2026-12-15');
  assert.equal(muatDompet().utangPiutang[0].lunas, true);
  assert.ok(renderDompet().includes('dp-cal-grid'));
});

await uji('16. Batch 3: Lampiran Struk Terenkripsi AES-GCM (#5) & pembersihan saat hapus', async () => {
  resetStrukMemUntukUji();
  const sample = 'data:image/jpeg;base64,ABC123';
  await simpanStrukTx('tx-struk-1', sample, 'SandiStruk#99');
  assert.equal(await muatStrukTx('tx-struk-1', ''), null);
  assert.equal(await muatStrukTx('tx-struk-1', 'SandiStruk#99'), sample);
  await hapusStrukTx('tx-struk-1');
  assert.equal(await muatStrukTx('tx-struk-1', 'SandiStruk#99'), null);
});

await uji('17. Batch 3: Multi-Mata Uang per Tx & Wizard Impor CSV Bank Fleksibel (#13)', () => {
  const idr = konversiKeDasar(10, 'USD', 'IDR', { USD: 16500 });
  assert.equal(idr, 165000);
  const usd = konversiKeDasar(165000, 'IDR', 'USD', { USD: 16500 });
  assert.equal(usd, 10);

  const bankCsv = 'Date;Description;Debit;Credit\n15/12/2026;Kopi Kenangan;25.000;\n15/12/2026;Gaji Bulanan;;5.000.000';
  const existing = [{ tipe: 'keluar', nominal: 25000, judul: 'Kopi Kenangan', tanggal: '2026-12-15' }];
  const wiz = bangunPratinjauImporCsv(bankCsv, null, existing, '2026-12-15', deteksiKategori, cariTransaksiDuplikat);
  assert.equal(wiz.kandidat.length, 2);
  assert.equal(wiz.kandidat[0].duplikat, true);
  assert.equal(wiz.kandidat[0].pilih, false);
  assert.equal(wiz.kandidat[1].tx.tipe, 'masuk');
  assert.equal(wiz.kandidat[1].tx.nominal, 5000000);

  // Regresi: tanda '+' di kolom nominal tunggal -> 'masuk', fallback debet/kredit saat nominal kosong, dan delimiter ';' tidak memecah koma
  const signedCsv = 'Date;Description;Amount;Debit;Credit\n15/12/2026;Bonus, Akhir Tahun;+750000;;\n15/12/2026;\'=Refund;; ;25000';
  const wiz2 = bangunPratinjauImporCsv(signedCsv, null, [], '2026-12-15', deteksiKategori, cariTransaksiDuplikat);
  assert.equal(wiz2.kandidat.length, 2);
  assert.equal(wiz2.kandidat[0].tx.judul, 'Bonus, Akhir Tahun');
  assert.equal(wiz2.kandidat[0].tx.tipe, 'masuk');
  assert.equal(wiz2.kandidat[0].tx.nominal, 750000);
  assert.equal(wiz2.kandidat[1].tx.judul, '=Refund');
  assert.equal(wiz2.kandidat[1].tx.tipe, 'masuk');
  assert.equal(wiz2.kandidat[1].tx.nominal, 25000);
});

await uji('18. Batch 3: OCR Daftar Item, Ringkasan Markdown, Widget Bento & Asisten dompet_catat (#14)', async () => {
  const ocr = 'KOPITIAM JAYA\nKopi Susu 2x 24.000\nRoti Bakar 18.000\nDates Syrup 15.000\nGRAND TOTAL Rp 57.000\n15/12/2026';
  const h = ekstrakStrukDariTeks(ocr, '2026-12-15');
  assert.equal(h.nominal, 57000);
  assert.equal(h.itemStruk.length, 3);
  assert.equal(h.itemStruk[0].qty, 2);
  assert.equal(h.itemStruk[2].nama, 'Dates Syrup');

  localStorage.clear();
  resetCacheDompetUntukUji();
  setWidgetBerandaDompet(true);
  const resKonf = await jalankanTool('dompet_catat', { teks: 'sarapan 18rb' });
  assert.equal(resKonf.butuhKonfirmasi, true);
  const resOk = await jalankanTool('dompet_catat', { teks: 'sarapan 18rb' }, { sudahKonfirmasi: true });
  assert.equal(resOk.ok, true);
  assert.equal(muatDompet().transaksi.length, 1);

  const { rincianDompet } = await import(`../../docs/home/bento-dompet.js${q}`);
  await simpanDompet({...muatDompet(),anggaranTotal:20000,sembunyiNominal:false});
  assert.match(rincianDompet(muatDompet().transaksi[0].tanggal), /90%/);
  await simpanDompet({...muatDompet(),sembunyiNominal:true});
  assert.equal(rincianDompet(),'');
  await simpanDompet({...muatDompet(),sembunyiNominal:false});
  const bento = ringkasUntukBerandaBento('2026-12-15');
  assert.ok(bento && bento.ada && !bento.terkunci);
  setWidgetBerandaDompet(false);
  assert.equal(ringkasUntukBerandaBento('2026-12-15'), null);
  assert.equal(rincianDompet(),'');
  setWidgetBerandaDompet(true);

  const d = muatDompet();
  const ring = hitungRingkasanBulan(d, '2026-12');
  const md = bangunRingkasanMarkdown(d, ring, rentangPeriode('2026-12', 1), null, n => formatNominal(n, 'IDR', false));
  assert.ok(md.includes('# Ringkasan Dompet') && md.includes('18.000'));
});

await uji('19. Pintasan: hanya baca, nominal tersamar, kunci, transaksi hilang dan penyimpanan penuh', async () => {
  localStorage.clear();
  resetCacheDompetUntukUji();
  const tx = await tambahTransaksi({tipe:'keluar', judul:'Kopi sore', nominal:123456, tanggal:'2026-12-01', kategori:'makanan'});
  const simpan = dom.window.Storage.prototype.setItem;
  try {
    dom.window.Storage.prototype.setItem = () => { throw new Error('Penuh'); };
    await assert.rejects(simpanDompet({...muatDompet(),pintasan:{id:tx.id}},true));
    assert.equal(muatDompet().pintasan,null);
  } finally { dom.window.Storage.prototype.setItem = simpan; }
  await simpanDompet({...muatDompet(),sembunyiNominal:true,pintasan:{id:tx.id}},true);
  await aktifkanKunciDompet('PintasanUji2026');
  kunciUlangDompet();
  bukaPintasanDompet();
  assert.doesNotMatch(renderDompet(),/Kopi sore|dp-rincian/);
  await bukaKunciDompet('PintasanUji2026');
  const sebelum = JSON.stringify(muatDompet());
  const html = renderDompet();
  assert.match(html,/Kopi sore/);
  assert.match(html,/•••••/);
  assert.doesNotMatch(html,/123[.,]?456|data-dp-edit-tx|data-dp-del-tx/);
  assert.equal(JSON.stringify(muatDompet()),sebelum);
  await hapusTransaksi(tx.id);
  assert.equal(muatDompet().pintasan,null);
  bukaPintasanDompet();
  assert.doesNotMatch(renderDompet(),/dp-rincian/);
  await simpanDompet({...muatDompet(),pintasan:{tab:'anggaran'}},true);
  bukaPintasanDompet();
  assert.match(renderDompet(),/aria-selected="true" class="dp-tab on" data-dp-tab="anggaran"/);
});

console.log(`Dompet: ${lolos}/${lolos} lulus.`);
process.exit(0);
