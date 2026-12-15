/* Dompet Pribadi — Logika Murni Batch 1 (0 DOM, 100% offline):
   - #1 Multi-Kantong / Akun & Transfer Antar-Akun
   - #2 Siklus Gajian Kustom (tanggal mulai 1..28)
   - #3 Chip Cepat Favorit & Auto-Saran
   - #6 Safe-to-Spend Harian
   - #8 Deteksi "Bocor Halus", Anomali Kenaikan & Anti-Duplikat */

export const JENIS_AKUN = Object.freeze([
  { id: 'tunai',    label: 'Tunai',    ikon: 'i-coin',   warna: '#3F6F5B' },
  { id: 'bank',     label: 'Bank',     ikon: 'i-arch',   warna: '#2F6E8F' },
  { id: 'ewallet',  label: 'E-Wallet', ikon: 'i-phone',  warna: '#6A5B9A' },
  { id: 'tabungan', label: 'Tabungan', ikon: 'i-star',   warna: '#B5723A' },
]);

const SET_JENIS_AKUN = new Set(JENIS_AKUN.map(a => a.id));

export function akunBawaanDompet() {
  return [
    { id: 'akun-tunai',    nama: 'Tunai',    jenis: 'tunai',    warna: '#3F6F5B', saldoAwal: 0 },
    { id: 'akun-bank',     nama: 'Bank',     jenis: 'bank',     warna: '#2F6E8F', saldoAwal: 0 },
    { id: 'akun-ewallet',  nama: 'E-Wallet', jenis: 'ewallet',  warna: '#6A5B9A', saldoAwal: 0 },
    { id: 'akun-tabungan', nama: 'Tabungan', jenis: 'tabungan', warna: '#B5723A', saldoAwal: 0 },
  ];
}

export function infoJenisAkun(jenis) {
  return JENIS_AKUN.find(a => a.id === jenis) || JENIS_AKUN[0];
}

export function normalisasiAkun(item, idx = 0) {
  if (!item || typeof item !== 'object') return null;
  const nama = String(item.nama || '').trim().slice(0, 40);
  if (!nama) return null;
  const jenis = SET_JENIS_AKUN.has(item.jenis) ? item.jenis : 'bank';
  const def = JENIS_AKUN.find(x => x.id === jenis) || JENIS_AKUN[idx % JENIS_AKUN.length];
  const warna = typeof item.warna === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.warna) ? item.warna : def.warna;
  const saldoAwal = Number.isFinite(Number(item.saldoAwal)) ? Math.round(Number(item.saldoAwal) * 100) / 100 : 0;
  return {
    id: String(item.id || `akun-${Date.now().toString(36)}-${idx}`).slice(0, 64),
    nama,
    jenis,
    warna,
    saldoAwal,
  };
}

/** Hitung saldo riil setiap kantong/akun (transfer hanya memindahkan antar kantong, bukan income/expense). */
export function hitungSaldoAkun(data) {
  const akunList = Array.isArray(data?.akun) && data.akun.length ? data.akun : akunBawaanDompet();
  const peta = new Map(akunList.map(a => [a.id, { ...a, saldo: Number(a.saldoAwal) || 0, masuk: 0, keluar: 0 }]));
  const fallbackId = akunList[0]?.id;
  for (const tx of Array.isArray(data?.transaksi) ? data.transaksi : []) {
    if (!tx) continue;
    const n = Number(tx.nominal) || 0;
    if (tx.tipe === 'transfer') {
      const asal = peta.get(tx.akunId || fallbackId);
      const tujuan = peta.get(tx.akunTujuanId);
      if (asal && tujuan && asal.id !== tujuan.id) {
        asal.saldo -= n;
        tujuan.saldo += n;
      }
      continue;
    }
    const target = peta.get(tx.akunId) || peta.get(fallbackId);
    if (!target) continue;
    if (tx.tipe === 'masuk') { target.saldo += n; target.masuk += n; }
    else { target.saldo -= n; target.keluar += n; }
  }
  const daftar = [...peta.values()].map(a => ({
    ...a,
    saldo: Math.round(a.saldo * 100) / 100,
    masuk: Math.round(a.masuk * 100) / 100,
    keluar: Math.round(a.keluar * 100) / 100,
  }));
  const totalSaldo = Math.round(daftar.reduce((s, a) => s + a.saldo, 0) * 100) / 100;
  return { daftar, totalSaldo };
}

/* ── #2 Siklus Gajian Kustom (hariGajian = 1..28) ── */
function isoDariYMD(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}
function geserHari(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDariYMD(y, m, d + delta);
}
function selisihHari(dari, ke) {
  const [y1, m1, d1] = dari.split('-').map(Number);
  const [y2, m2, d2] = ke.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/**
 * Mengembalikan rentang tanggal inklusif `{ mulai, akhir, label, kunci, hariTotal }`
 * untuk `kunciBulan` (`YYYY-MM`).
 * Bila `hariGajian === 1`, periode = `YYYY-MM-01` s/d akhir bulan tersebut.
 * Bila `hariGajian === 25`, periode `2026-12` = `2026-11-25` s/d `2026-12-24`.
 */
export function rentangPeriode(kunciBulan, hariGajian = 1) {
  const hg = Math.min(28, Math.max(1, Math.floor(Number(hariGajian) || 1)));
  const [y, m] = String(kunciBulan).split('-').map(Number);
  if (hg === 1) {
    const maks = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const mulai = isoDariYMD(y, m, 1);
    const akhir = isoDariYMD(y, m, maks);
    return { kunci: kunciBulan, mulai, akhir, hariGajian: 1, hariTotal: maks };
  }
  const mulai = isoDariYMD(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1, hg);
  const akhir = geserHari(isoDariYMD(y, m, hg), -1);
  return { kunci: kunciBulan, mulai, akhir, hariGajian: hg, hariTotal: selisihHari(mulai, akhir) + 1 };
}

/** Menentukan kunci periode `YYYY-MM` tempat sebuah tanggal ISO berada. */
export function kunciPeriodeDariTanggal(tanggalISO, hariGajian = 1) {
  const hg = Math.min(28, Math.max(1, Math.floor(Number(hariGajian) || 1)));
  const [y, m, d] = String(tanggalISO).split('-').map(Number);
  if (hg === 1 || d < hg) return `${y}-${String(m).padStart(2, '0')}`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

export function dalamPeriode(tanggalISO, periode) {
  return typeof tanggalISO === 'string' && tanggalISO >= periode.mulai && tanggalISO <= periode.akhir;
}

/* ── #3 Chip Cepat Favorit (otomatis dipelajari dari frekuensi transaksi) ── */
export function ambilChipFavorit(transaksi, maks = 6) {
  const peta = new Map();
  for (const tx of Array.isArray(transaksi) ? transaksi : []) {
    if (!tx || tx.tipe === 'transfer' || tx.sumberLanggananId) continue;
    const key = `${tx.tipe}|${tx.kategori}|${String(tx.judul || '').trim().toLowerCase()}|${tx.nominal}`;
    const ada = peta.get(key);
    if (ada) {
      ada.hitung++;
      if ((tx.tanggal || '') > ada.terakhir) ada.terakhir = tx.tanggal;
    } else {
      peta.set(key, {
        tipe: tx.tipe,
        kategori: tx.kategori,
        judul: tx.judul,
        nominal: tx.nominal,
        akunId: tx.akunId || '',
        hitung: 1,
        terakhir: tx.tanggal || '',
      });
    }
  }
  return [...peta.values()]
    .sort((a, b) => b.hitung - a.hitung || b.terakhir.localeCompare(a.terakhir))
    .slice(0, maks);
}

/* ── #6 Safe-to-Spend Harian ── */
export function hitungSafeToSpend(data, ringkasan, periode, hariIniISO) {
  const keluar = Number(ringkasan?.keluar) || 0;
  const masuk = Number(ringkasan?.masuk) || 0;
  const basis = (Number(data?.anggaranTotal) || 0) > 0
    ? { nilai: Number(data.anggaranTotal), sumber: 'anggaran' }
    : (masuk > 0 ? { nilai: masuk, sumber: 'pemasukan' } : { nilai: 0, sumber: 'kosong' });

  if (basis.nilai <= 0) return { tersedia: false, perHari: 0, sisaDana: 0, sisaLangganan: 0, sisaHari: 0, sumber: 'kosong' };

  // Hitung langganan aktif yang jatuh temponya belum lewat & masih dalam periode ini
  let sisaLangganan = 0;
  for (const s of Array.isArray(data?.langganan) ? data.langganan : []) {
    if (!s || s.aktif === false) continue;
    if (s.jatuhTempo >= hariIniISO && s.jatuhTempo <= periode.akhir) {
      sisaLangganan += Number(s.nominal) || 0;
    }
  }
  const sisaDana = basis.nilai - keluar - sisaLangganan;
  const sisaHari = hariIniISO > periode.akhir
    ? 0
    : (hariIniISO < periode.mulai ? periode.hariTotal : selisihHari(hariIniISO, periode.akhir) + 1);
  const perHari = sisaHari > 0 ? Math.floor(sisaDana / sisaHari) : 0;
  return {
    tersedia: true,
    perHari,
    sisaDana: Math.round(sisaDana * 100) / 100,
    sisaLangganan: Math.round(sisaLangganan * 100) / 100,
    sisaHari,
    sumber: basis.sumber,
  };
}

/* ── #8 Deteksi Bocor Halus, Anomali Kenaikan & Anti-Duplikat ── */
export function deteksiWawasanCerdas(data, periode, hariIniISO, kategoriInfoFn) {
  const wawasan = [];
  const txList = Array.isArray(data?.transaksi) ? data.transaksi : [];
  const mu = data?.mataUang || 'IDR';
  const batasKecil = mu === 'IDR' ? 30000 : (mu === 'JPY' ? 500 : 10);

  // 1. Bocor halus 7 hari terakhir: >= 4 transaksi pengeluaran kecil
  const mulai7 = geserHari(hariIniISO, -6);
  const kecil = txList.filter(t => t.tipe === 'keluar' && t.tanggal >= mulai7 && t.tanggal <= hariIniISO && t.nominal <= batasKecil);
  if (kecil.length >= 4) {
    const totalKecil = Math.round(kecil.reduce((s, x) => s + x.nominal, 0) * 100) / 100;
    wawasan.push({
      jenis: 'bocor',
      jumlah: kecil.length,
      total: totalKecil,
      batas: batasKecil,
    });
  }

  // 2. Anomali lonjakan kategori dibanding rata-rata 3 periode sebelumnya (>= 25% & minimal ada 2 periode histori)
  const geserBulan = (k, d) => {
    const [y, m] = k.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + d, 1));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  const perPeriodeIni = {};
  for (const tx of txList) {
    if (tx.tipe !== 'keluar' || !dalamPeriode(tx.tanggal, periode)) continue;
    perPeriodeIni[tx.kategori] = (perPeriodeIni[tx.kategori] || 0) + tx.nominal;
  }
  const periodeHist = [-1, -2, -3].map(d => rentangPeriode(geserBulan(periode.kunci, d), periode.hariGajian));
  for (const [kat, nilaiIni] of Object.entries(perPeriodeIni)) {
    const histori = [];
    for (const ph of periodeHist) {
      let tot = 0;
      for (const tx of txList) {
        if (tx.tipe === 'keluar' && tx.kategori === kat && dalamPeriode(tx.tanggal, ph)) tot += tx.nominal;
      }
      if (tot > 0) histori.push(tot);
    }
    if (histori.length < 2) continue;
    const rata = histori.reduce((a, b) => a + b, 0) / histori.length;
    if (rata <= 0) continue;
    const naikPersen = Math.round(((nilaiIni - rata) / rata) * 100);
    if (naikPersen >= 25) {
      const info = kategoriInfoFn ? kategoriInfoFn(kat, 'keluar') : { label: kat };
      wawasan.push({
        jenis: 'anomali',
        kategori: kat,
        label: info.label,
        naikPersen,
        nilaiIni: Math.round(nilaiIni * 100) / 100,
        rata: Math.round(rata * 100) / 100,
      });
    }
  }
  return wawasan;
}

/** Cek apakah transaksi kandidat identik dengan transaksi lain yang sudah ada (anti-duplikat). */
export function cariTransaksiDuplikat(transaksi, kandidat, kecualikanId = '') {
  if (!kandidat) return null;
  const judulNorm = String(kandidat.judul || '').trim().toLowerCase();
  const nom = Number(kandidat.nominal);
  return (Array.isArray(transaksi) ? transaksi : []).find(tx =>
    tx.id !== kecualikanId &&
    tx.tipe === kandidat.tipe &&
    tx.tanggal === kandidat.tanggal &&
    Math.abs((Number(tx.nominal) || 0) - nom) < 0.001 &&
    String(tx.judul || '').trim().toLowerCase() === judulNorm
  ) || null;
}
