/* Dompet Pribadi & Pelacak Langganan — Logika Murni (0 DOM, 100% offline).
   - Parser input kilat 1 baris ("kopi 25rb", "gaji +5jt", "netflix 54k /bulan")
   - Model transaksi, langganan, anggaran & normalisasi ketat
   - Format multi-mata uang + mode privasi (samarkan nominal)
   - Perhitungan jatuh tempo langganan, peringatan H-3 & pembuat acara kalender
   - Analitik bulanan, arus kas harian, komparasi bulan lalu & tanya-jawab lokal
   - Ekstraktor struk OCR lokal (Tesseract)
   - Ekspor/impor CSV aman (mitigasi injeksi rumus Excel/Sheets) & RFC-4180 */

import {
  JENIS_AKUN, akunBawaanDompet, infoJenisAkun, normalisasiAkun, hitungSaldoAkun,
  rentangPeriode, kunciPeriodeDariTanggal, dalamPeriode,
  ambilChipFavorit, hitungSafeToSpend, deteksiWawasanCerdas, cariTransaksiDuplikat,
} from './fitur-b1.js?v=20261216024527';
import {
  IKON_KUSTOM_PILIHAN, WARNA_KUSTOM_PILIHAN,
  normalisasiKategoriKustom, normalisasiTags, ekstrakTagDariTeks, daftarTagPopuler,
  hitungSavingsRate, hitungNoSpendPeriode, seriTrenBulanan,
  normalisasiRiwayatHarga, daftarTrialMendatang, hitungEvaluasiLangganan,
  normalisasiTargetTabungan, hitungProgresTarget,
  normalisasiUtangPiutang, ringkasUtangPiutang,
} from './fitur-b2.js?v=20261216024527';
import {
  KURS_BAWAAN_IDR, normalisasiKursManual, konversiKeDasar,
  parseTabelCsv, deteksiPemetaanCsv, bangunPratinjauImporCsv,
  ekstrakItemStrukDariTeks, bangunRingkasanMarkdown,
} from './fitur-b3.js?v=20261216024527';

export {
  JENIS_AKUN, akunBawaanDompet, infoJenisAkun, normalisasiAkun, hitungSaldoAkun,
  rentangPeriode, kunciPeriodeDariTanggal, dalamPeriode,
  ambilChipFavorit, hitungSafeToSpend, deteksiWawasanCerdas, cariTransaksiDuplikat,
  IKON_KUSTOM_PILIHAN, WARNA_KUSTOM_PILIHAN,
  normalisasiKategoriKustom, normalisasiTags, ekstrakTagDariTeks, daftarTagPopuler,
  hitungSavingsRate, hitungNoSpendPeriode, seriTrenBulanan,
  normalisasiRiwayatHarga, daftarTrialMendatang, hitungEvaluasiLangganan,
  normalisasiTargetTabungan, hitungProgresTarget,
  normalisasiUtangPiutang, ringkasUtangPiutang,
  KURS_BAWAAN_IDR, normalisasiKursManual, konversiKeDasar,
  parseTabelCsv, deteksiPemetaanCsv, bangunPratinjauImporCsv,
  ekstrakItemStrukDariTeks, bangunRingkasanMarkdown,
};

export const VERSI_SKEMA_DOMPET = 4;

export const MATA_UANG_LIST = Object.freeze([
  { kode: 'IDR', simbol: 'Rp', desimal: 0, locale: 'id-ID', nama: 'Rupiah (IDR)' },
  { kode: 'USD', simbol: '$', desimal: 2, locale: 'en-US', nama: 'US Dollar (USD)' },
  { kode: 'JPY', simbol: '¥', desimal: 0, locale: 'ja-JP', nama: 'Yen (JPY)' },
  { kode: 'EUR', simbol: '€', desimal: 2, locale: 'de-DE', nama: 'Euro (EUR)' },
  { kode: 'SGD', simbol: 'S$', desimal: 2, locale: 'en-SG', nama: 'Singapore Dollar (SGD)' },
  { kode: 'MYR', simbol: 'RM', desimal: 2, locale: 'ms-MY', nama: 'Ringgit (MYR)' },
]);

export const KATEGORI_KELUAR = Object.freeze([
  { id: 'makanan', label: 'Makanan & Minum', ikon: 'i-utensils', warna: '#C46D3B' },
  { id: 'transport', label: 'Transportasi', ikon: 'i-move', warna: '#3B7A8C' },
  { id: 'tagihan', label: 'Tagihan & Utilitas', ikon: 'i-bolt', warna: '#8C6239' },
  { id: 'belanja', label: 'Belanja', ikon: 'i-store', warna: '#9A5B7B' },
  { id: 'hiburan', label: 'Hiburan & Langganan', ikon: 'i-film', warna: '#6A5B9A' },
  { id: 'kesehatan', label: 'Kesehatan', ikon: 'i-heart', warna: '#B84B4B' },
  { id: 'pendidikan', label: 'Pendidikan', ikon: 'i-book', warna: '#4A6B8A' },
  { id: 'lainnya', label: 'Lainnya', ikon: 'i-circle', warna: '#7C776D' },
]);

export const KATEGORI_MASUK = Object.freeze([
  { id: 'gaji', label: 'Gaji', ikon: 'i-coin', warna: '#3F6F5B' },
  { id: 'bonus', label: 'Bonus & Freelance', ikon: 'i-sparkle', warna: '#5B8A4A' },
  { id: 'investasi', label: 'Investasi', ikon: 'i-chart', warna: '#2F6E8F' },
  { id: 'hadiah', label: 'Hadiah', ikon: 'i-star', warna: '#B5723A' },
  { id: 'lainnya_masuk', label: 'Pemasukan Lain', ikon: 'i-plus', warna: '#6B675F' },
]);

export const SEMUA_KATEGORI = Object.freeze([...KATEGORI_KELUAR, ...KATEGORI_MASUK]);
const PETA_KATEGORI = new Map(SEMUA_KATEGORI.map(k => [k.id, k]));
const ID_KELUAR = new Set(KATEGORI_KELUAR.map(k => k.id));
const ID_MASUK = new Set(KATEGORI_MASUK.map(k => k.id));
const KODE_MU = new Set(MATA_UANG_LIST.map(m => m.kode));
const SIKLUS_VALID = new Set(['mingguan', 'bulanan', 'tahunan']);

const KATA_KUNCI_KATEGORI = Object.freeze([
  { tipe: 'masuk', kat: 'gaji', kata: ['gaji', 'salary', 'payroll', 'upah', '給料'] },
  { tipe: 'masuk', kat: 'bonus', kata: ['bonus', 'freelance', 'proyek', 'komisi', 'tip', 'bayaran', 'cair', 'honor', 'refund', 'cashback', 'ボーナス'] },
  { tipe: 'masuk', kat: 'investasi', kata: ['dividen', 'bunga', 'profit', 'return', 'saham', 'reksadana', 'kripto', 'bunga bank', '配当'] },
  { tipe: 'masuk', kat: 'hadiah', kata: ['hadiah', 'angpao', 'thr', 'kado', 'hibah', 'kiriman', 'gift'] },
  { tipe: 'keluar', kat: 'makanan', kata: ['kopi', 'coffee', 'teh', 'makan', 'nasi', 'sarapan', 'siang', 'malam', 'bakso', 'mie', 'ramen', 'burger', 'pizza', 'roti', 'kue', 'jajan', 'snack', 'boba', 'minum', 'cafe', 'kafe', 'resto', 'warung', 'warteg', 'gofood', 'grabfood', 'shopeefood', 'lunch', 'dinner', 'breakfast', 'food', 'grocer', 'sembako', 'beras', 'galon', 'air mineral', 'スーパー', 'ランチ', 'コーヒー'] },
  { tipe: 'keluar', kat: 'transport', kata: ['bensin', 'pertamax', 'pertalite', 'solar', 'bbm', 'parkir', 'tol', 'ojol', 'gojek', 'grab', 'maxim', 'taksi', 'taxi', 'bus', 'kereta', 'krl', 'mrt', 'lrt', 'transjakarta', 'pesawat', 'tiket', 'servis', 'service', 'oli', 'tambal', 'uber', 'fuel', 'train', '電車', 'タクシー'] },
  { tipe: 'keluar', kat: 'tagihan', kata: ['listrik', 'pln', 'token', 'air', 'pdam', 'wifi', 'internet', 'indihome', 'biznet', 'pulsa', 'paket data', 'kuota', 'telkom', 'sewa', 'kos', 'kontrakan', 'cicilan', 'kpr', 'pajak', 'bpjs', 'asuransi', 'tagihan', 'iuran', 'cloud', 'icloud', 'gdrive', 'hosting', 'domain', 'bill', 'rent', 'electric', 'water', '家賃', '電気'] },
  { tipe: 'keluar', kat: 'hiburan', kata: ['netflix', 'spotify', 'youtube', 'disney', 'prime', 'hbo', 'vidio', 'apple music', 'bioskop', 'nonton', 'film', 'game', 'steam', 'playstation', 'nintendo', 'topup', 'top up', 'konser', 'karaoke', 'langganan', 'subscription', 'musik', 'music', 'chatgpt', 'claude', 'canva', 'notion', 'adobe', 'figma', 'movie', '映画'] },
  { tipe: 'keluar', kat: 'belanja', kata: ['belanja', 'beli', 'baju', 'sepatu', 'tas', 'celana', 'jaket', 'skincare', 'sabun', 'shampoo', 'tokopedia', 'shopee', 'lazada', 'blibli', 'indomaret', 'alfamart', 'supermarket', 'mall', 'elektronik', 'hp', 'charger', 'kabel', 'buku', 'alat tulis', 'shop', 'amazon', 'shopping', '買'] },
  { tipe: 'keluar', kat: 'kesehatan', kata: ['obat', 'apotek', 'dokter', 'klinik', 'rs', 'rumah sakit', 'gigi', 'vitamin', 'gym', 'fitness', 'yoga', 'kesehatan', 'lab', 'checkup', 'medical', 'pharmacy', 'hospital', '病院', '薬'] },
  { tipe: 'keluar', kat: 'pendidikan', kata: ['kursus', 'kelas', 'les', 'kuliah', 'spp', 'ukts', 'udemy', 'coursera', 'seminar', 'workshop', 'ujian', 'sertifikasi', 'ebook', 'buku pelajaran', 'tuition', 'course', '本', '講座'] },
]);

export function infoKategori(id, tipe = 'keluar', kategoriKustom = []) {
  if (id === 'transfer' || tipe === 'transfer') {
    return { id: 'transfer', label: 'Transfer', ikon: 'i-repeat', warna: '#4A6B8A' };
  }
  const k = PETA_KATEGORI.get(id);
  if (k) return k;
  if (Array.isArray(kategoriKustom) && kategoriKustom.length) {
    const cus = kategoriKustom.find(x => x && x.id === id);
    if (cus) return cus;
  }
  return tipe === 'masuk' ? KATEGORI_MASUK[KATEGORI_MASUK.length - 1] : KATEGORI_KELUAR[KATEGORI_KELUAR.length - 1];
}

export function daftarKategoriAktif(tipe, kategoriKustom = []) {
  const dasar = tipe === 'masuk' ? KATEGORI_MASUK : KATEGORI_KELUAR;
  const ekstra = (Array.isArray(kategoriKustom) ? kategoriKustom : []).filter(k => k && k.tipe === tipe);
  return [...dasar, ...ekstra];
}

export function infoMataUang(kode) {
  return MATA_UANG_LIST.find(m => m.kode === kode) || MATA_UANG_LIST[0];
}

export function tanggalHariIniISO(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function bulanDariISO(iso) {
  return typeof iso === 'string' && /^\d{4}-\d{2}/.test(iso) ? iso.slice(0, 7) : tanggalHariIniISO().slice(0, 7);
}

export function tanggalISOValid(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export function geserTanggalISO(iso, hari) {
  const base = tanggalISOValid(iso) ? iso : tanggalHariIniISO();
  const [y, m, d] = base.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + (Number(hari) || 0)));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

export function selisihHariISO(dariISO, keISO) {
  if (!tanggalISOValid(dariISO) || !tanggalISOValid(keISO)) return 0;
  const [y1, m1, d1] = dariISO.split('-').map(Number);
  const [y2, m2, d2] = keISO.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function geserBulanYYYYMM(bulan, delta) {
  const ok = typeof bulan === 'string' && /^\d{4}-\d{2}$/.test(bulan) ? bulan : tanggalHariIniISO().slice(0, 7);
  const [y, m] = ok.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + (Number(delta) || 0), 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function tambahSiklusTanggal(iso, siklus) {
  const base = tanggalISOValid(iso) ? iso : tanggalHariIniISO();
  const [y, m, d] = base.split('-').map(Number);
  if (siklus === 'mingguan') return geserTanggalISO(base, 7);
  if (siklus === 'tahunan') {
    const maksHari = new Date(Date.UTC(y + 1, m, 0)).getUTCDate();
    return `${y + 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, maksHari)).padStart(2, '0')}`;
  }
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const maksHari = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, maksHari)).padStart(2, '0')}`;
}

export function idAcak(prefiks = 'd') {
  const rand = globalThis.crypto?.randomUUID?.()?.slice(0, 12)
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefiks}-${rand}`;
}

export function formatNominal(nilai, kodeMataUang = 'IDR', sembunyi = false, opsi = {}) {
  const mu = infoMataUang(kodeMataUang);
  if (sembunyi) return `${mu.simbol} •••••`;
  const angka = Number.isFinite(Number(nilai)) ? Number(nilai) : 0;
  const neg = angka < 0;
  const abs = Math.abs(angka);
  let badan;
  if (opsi.ringkas) {
    if (abs >= 1e9) badan = `${(abs / 1e9).toFixed(1).replace(/\.0$/, '')}M`;
    else if (abs >= 1e6) badan = `${(abs / 1e6).toFixed(1).replace(/\.0$/, '')}jt`;
    else if (abs >= 1e3 && mu.desimal === 0) badan = `${(abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1).replace(/\.0$/, '')}rb`;
    else badan = abs.toFixed(mu.desimal);
  } else {
    try {
      badan = new Intl.NumberFormat(mu.locale, {
        minimumFractionDigits: mu.desimal,
        maximumFractionDigits: mu.desimal,
      }).format(abs);
    } catch {
      badan = abs.toFixed(mu.desimal);
    }
  }
  const tanda = opsi.tampilkanPlus && angka > 0 ? '+' : (neg ? '−' : '');
  const spasi = mu.kode === 'IDR' || mu.kode === 'MYR' ? ' ' : '';
  return `${tanda}${mu.simbol}${spasi}${badan}`;
}

export function uraiAngkaMentah(token) {
  if (typeof token !== 'string') return NaN;
  let t = token.trim().toLowerCase();
  let pengali = 1;
  t = t.replace(/^(rp\.?|idr|usd|jpy|eur|sgd|myr|\$|€|¥|rm|s\$)\s*/i, '');
  const sufiks = t.match(/(juta|jt|ribu|rb|mil|miliar|m|k|b)$/i);
  if (sufiks) {
    const sf = sufiks[1].toLowerCase();
    if (sf === 'rb' || sf === 'ribu' || sf === 'k') pengali = 1e3;
    else if (sf === 'jt' || sf === 'juta') pengali = 1e6;
    else if (sf === 'm' || sf === 'mil' || sf === 'miliar' || sf === 'b') pengali = 1e6;
    if (sf === 'miliar' || sf === 'b') pengali = 1e9;
    t = t.slice(0, -sufiks[0].length);
  }
  t = t.replace(/\s+/g, '');
  if (!t || !/^\d[\d.,]*$/.test(t)) return NaN;

  // Bedakan pemisah ribuan vs desimal secara akurat
  const jmlTitik = (t.match(/\./g) || []).length;
  const jmlKoma = (t.match(/,/g) || []).length;
  if (jmlTitik > 0 && jmlKoma > 0) {
    const titikTerakhir = t.lastIndexOf('.');
    const komaTerakhir = t.lastIndexOf(',');
    if (komaTerakhir > titikTerakhir) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
  } else if (jmlTitik > 1) {
    t = t.replace(/\./g, '');
  } else if (jmlKoma > 1) {
    t = t.replace(/,/g, '');
  } else if (jmlTitik === 1) {
    const [, frac] = t.split('.');
    if (pengali === 1 && frac.length === 3) t = t.replace('.', '');
  } else if (jmlKoma === 1) {
    const [, frac] = t.split(',');
    if (pengali === 1 && frac.length === 3) t = t.replace(',', '');
    else t = t.replace(',', '.');
  }
  const n = Number(t) * pengali;
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : NaN;
}

export function deteksiKategori(teks, tipePaksa = null) {
  const s = String(teks || '').toLowerCase();
  if (!s) return { tipe: tipePaksa || 'keluar', kategori: tipePaksa === 'masuk' ? 'lainnya_masuk' : 'lainnya' };
  for (const aturan of KATA_KUNCI_KATEGORI) {
    if (tipePaksa && aturan.tipe !== tipePaksa) continue;
    for (const k of aturan.kata) {
      const re = new RegExp(`(^|[^\\p{L}\\p{N}])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}\\p{N}]|$)`, 'iu');
      if (re.test(s) || (k.length >= 4 && s.includes(k))) {
        return { tipe: aturan.tipe, kategori: aturan.kat };
      }
    }
  }
  return {
    tipe: tipePaksa || 'keluar',
    kategori: tipePaksa === 'masuk' ? 'lainnya_masuk' : 'lainnya',
  };
}

/**
 * Parser kilat 1 baris — mengembalikan null bila tidak ada nominal valid.
 * Contoh:
 *   "kopi 25rb" -> keluar, 25000, makanan, "Kopi"
 *   "gaji +5jt" -> masuk, 5000000, gaji, "Gaji"
 *   "netflix 54k /bulan" -> langganan bulanan 54000, hiburan
 *   "listrik 350.000 kemarin" -> keluar, 350000, tagihan, kemarin
 */
export function uraiInputCepat(teksMentah, hariIniISO = tanggalHariIniISO()) {
  const asli = String(teksMentah || '').trim();
  if (!asli) return null;

  const { tags, bersih: tanpaTag } = ekstrakTagDariTeks(asli);
  let sisa = tanpaTag;
  let siklus = null;
  const reSiklus = /(?:\/|\b)(mingguan|minggu|weekly|week|bulanan|bulan|bln|monthly|month|tahunan|tahun|thn|yearly|year)\b/i;
  const mSiklus = sisa.match(reSiklus);
  if (mSiklus) {
    const kw = mSiklus[1].toLowerCase();
    if (/minggu|week/.test(kw)) siklus = 'mingguan';
    else if (/tahun|thn|year/.test(kw)) siklus = 'tahunan';
    else siklus = 'bulanan';
    sisa = (sisa.slice(0, mSiklus.index) + ' ' + sisa.slice(mSiklus.index + mSiklus[0].length)).trim();
  }

  let tanggal = tanggalISOValid(hariIniISO) ? hariIniISO : tanggalHariIniISO();
  const reIso = /\b(\d{4}-\d{2}-\d{2})\b/;
  const mIso = sisa.match(reIso);
  if (mIso && tanggalISOValid(mIso[1])) {
    tanggal = mIso[1];
    sisa = sisa.replace(mIso[0], ' ').trim();
  } else if (/\b(kemarin|yesterday|昨日)\b/i.test(sisa)) {
    tanggal = geserTanggalISO(tanggal, -1);
    sisa = sisa.replace(/\b(kemarin|yesterday|昨日)\b/i, ' ').trim();
  } else if (/\b(lusa|tomorrow|besok|明日)\b/i.test(sisa)) {
    const geser = /\blusa\b/i.test(sisa) ? 2 : 1;
    tanggal = geserTanggalISO(tanggal, geser);
    sisa = sisa.replace(/\b(lusa|tomorrow|besok|明日)\b/i, ' ').trim();
  } else if (/\b(hari\s+ini|today|今日)\b/i.test(sisa)) {
    sisa = sisa.replace(/\b(hari\s+ini|today|今日)\b/i, ' ').trim();
  }

  // Temukan kandidat nominal (dengan opsional +/- dan prefiks mata uang / sufiks rb/k/jt)
  const reNom = /([+-])?\s*(?:(rp\.?|idr|usd|jpy|eur|sgd|myr|\$|€|¥|rm|s\$)\s*)?(\d[\d.,]*)\s*(juta|jt|ribu|rb|miliar|mil|k|m|b)?(?![\p{L}\d])/giu;
  let kandidat = null;
  let m;
  while ((m = reNom.exec(sisa)) !== null) {
    const teksToken = (m[2] || '') + m[3] + (m[4] || '');
    const nilai = uraiAngkaMentah(teksToken);
    if (!Number.isFinite(nilai) || nilai <= 0) continue;
    const skor = (m[2] ? 3 : 0) + (m[4] ? 3 : 0) + (m[1] ? 2 : 0) + (nilai >= 1000 ? 1 : 0);
    if (!kandidat || skor > kandidat.skor || (skor === kandidat.skor && nilai > kandidat.nilai)) {
      kandidat = {
        index: m.index,
        length: m[0].length,
        tanda: m[1] || '',
        nilai,
        skor,
      };
    }
  }
  if (!kandidat) return null;

  const teksLabel = (sisa.slice(0, kandidat.index) + ' ' + sisa.slice(kandidat.index + kandidat.length))
    .replace(/\s+/g, ' ')
    .replace(/^[-–—:,./\s]+|[-–—:,./\s]+$/g, '')
    .trim();

  let tipePaksa = null;
  if (kandidat.tanda === '+') tipePaksa = 'masuk';
  else if (kandidat.tanda === '-') tipePaksa = 'keluar';

  const deteksi = deteksiKategori(teksLabel || asli, tipePaksa);
  const labelRapi = teksLabel
    ? teksLabel.charAt(0).toUpperCase() + teksLabel.slice(1)
    : infoKategori(deteksi.kategori, deteksi.tipe).label;

  return {
    tipe: deteksi.tipe,
    nominal: kandidat.nilai,
    kategori: deteksi.kategori,
    judul: labelRapi.slice(0, 80),
    tanggal,
    catatan: '',
    tags,
    langganan: !!siklus,
    siklus: siklus || 'bulanan',
  };
}

export function normalisasiTransaksi(item, sekarang = Date.now(), idsKustomSah = null) {
  if (!item || typeof item !== 'object') return null;
  const nominal = Number(item.nominal);
  if (!Number.isFinite(nominal) || nominal <= 0) return null;
  const tipe = item.tipe === 'masuk' ? 'masuk' : (item.tipe === 'transfer' ? 'transfer' : 'keluar');
  const katSah = tipe === 'masuk' ? ID_MASUK : ID_KELUAR;
  const rawKat = String(item.kategori || '');
  const kustomSah = idsKustomSah ? idsKustomSah.has(rawKat) : rawKat.startsWith('k-');
  const kategori = tipe === 'transfer'
    ? 'transfer'
    : ((katSah.has(rawKat) || kustomSah) ? rawKat : (tipe === 'masuk' ? 'lainnya_masuk' : 'lainnya'));
  const tanggal = tanggalISOValid(item.tanggal) ? item.tanggal : tanggalHariIniISO();
  const judul = String(item.judul || '').trim().slice(0, 80)
    || (tipe === 'transfer' ? 'Transfer' : infoKategori(kategori, tipe).label);
  const akunId = typeof item.akunId === 'string' && item.akunId.trim() ? item.akunId.trim().slice(0, 64) : '';
  const akunTujuanId = tipe === 'transfer' && typeof item.akunTujuanId === 'string' && item.akunTujuanId.trim()
    ? item.akunTujuanId.trim().slice(0, 64)
    : '';
  const tags = normalisasiTags(item.tags || item.tag || []);
  const mataUangAsal = KODE_MU.has(String(item.mataUangAsal || '').toUpperCase())
    ? String(item.mataUangAsal).toUpperCase()
    : '';
  const nominalAsal = Number.isFinite(Number(item.nominalAsal)) && Number(item.nominalAsal) > 0
    ? Math.round(Number(item.nominalAsal) * 100) / 100
    : 0;
  const itemStruk = Array.isArray(item.itemStruk)
    ? item.itemStruk.slice(0, 20).map(it => ({
      nama: String(it?.nama || '').trim().slice(0, 48),
      qty: Math.max(1, Number(it?.qty) || 1),
      harga: Math.max(0, Number(it?.harga) || 0),
    })).filter(it => it.nama && it.harga > 0)
    : [];
  return {
    id: String(item.id || idAcak('tx')).slice(0, 80),
    tipe,
    nominal: Math.round(nominal * 100) / 100,
    kategori,
    judul,
    tanggal,
    catatan: String(item.catatan || '').trim().slice(0, 280),
    ...(tags.length ? { tags } : {}),
    ...(mataUangAsal && nominalAsal > 0 ? { mataUangAsal, nominalAsal } : {}),
    ...(item.adaStruk ? { adaStruk: true } : {}),
    ...(itemStruk.length ? { itemStruk } : {}),
    ...(akunId ? { akunId } : {}),
    ...(akunTujuanId ? { akunTujuanId } : {}),
    ...(item.sumberLanggananId ? { sumberLanggananId: String(item.sumberLanggananId).slice(0, 80) } : {}),
    dibuat: Number.isFinite(item.dibuat) ? item.dibuat : sekarang,
    diubah: Number.isFinite(item.diubah) ? item.diubah : sekarang,
  };
}

export function normalisasiLangganan(item, sekarang = Date.now(), idsKustomSah = null) {
  if (!item || typeof item !== 'object') return null;
  const nominal = Number(item.nominal);
  if (!Number.isFinite(nominal) || nominal <= 0) return null;
  const nama = String(item.nama || item.judul || '').trim().slice(0, 80);
  if (!nama) return null;
  const siklus = SIKLUS_VALID.has(item.siklus) ? item.siklus : 'bulanan';
  const rawKat = String(item.kategori || '');
  const kustomSah = idsKustomSah ? idsKustomSah.has(rawKat) : rawKat.startsWith('k-');
  const kategori = (ID_KELUAR.has(rawKat) || kustomSah) ? rawKat : 'hiburan';
  const jatuhTempo = tanggalISOValid(item.jatuhTempo) ? item.jatuhTempo : tanggalHariIniISO();
  const sifat = item.sifat === 'opsional' ? 'opsional' : 'wajib';
  const ujiCobaAkhir = tanggalISOValid(item.ujiCobaAkhir) ? item.ujiCobaAkhir : '';
  const riwayatHarga = normalisasiRiwayatHarga(item.riwayatHarga);
  return {
    id: String(item.id || idAcak('sub')).slice(0, 80),
    nama,
    nominal: Math.round(nominal * 100) / 100,
    siklus,
    kategori,
    jatuhTempo,
    sifat,
    ...(ujiCobaAkhir ? { ujiCobaAkhir } : {}),
    ...(riwayatHarga.length ? { riwayatHarga } : {}),
    aktif: item.aktif !== false,
    catatan: String(item.catatan || '').trim().slice(0, 200),
    dibuat: Number.isFinite(item.dibuat) ? item.dibuat : sekarang,
    diubah: Number.isFinite(item.diubah) ? item.diubah : sekarang,
  };
}

export function normalisasiDompetData(mentah) {
  const src = mentah && typeof mentah === 'object' ? mentah : {};
  const mataUang = KODE_MU.has(src.mataUang) ? src.mataUang : 'IDR';
  const kategoriKustom = [];
  const idsKatKustom = new Set();
  for (const x of Array.isArray(src.kategoriKustom) ? src.kategoriKustom.slice(0, 40) : []) {
    const kk = normalisasiKategoriKustom(x);
    if (kk && !idsKatKustom.has(kk.id)) { idsKatKustom.add(kk.id); kategoriKustom.push(kk); }
  }
  const transaksi = [];
  const idsTx = new Set();
  for (const x of Array.isArray(src.transaksi) ? src.transaksi.slice(0, 10000) : []) {
    const t = normalisasiTransaksi(x, Date.now(), idsKatKustom);
    if (!t || idsTx.has(t.id)) continue;
    idsTx.add(t.id);
    transaksi.push(t);
  }
  const langganan = [];
  const idsSub = new Set();
  for (const x of Array.isArray(src.langganan) ? src.langganan.slice(0, 500) : []) {
    const s = normalisasiLangganan(x, Date.now(), idsKatKustom);
    if (!s || idsSub.has(s.id)) continue;
    idsSub.add(s.id);
    langganan.push(s);
  }
  const anggaranKategori = {};
  if (src.anggaranKategori && typeof src.anggaranKategori === 'object') {
    for (const [k, v] of Object.entries(src.anggaranKategori)) {
      const n = Number(v);
      if ((ID_KELUAR.has(k) || idsKatKustom.has(k)) && Number.isFinite(n) && n > 0) {
        anggaranKategori[k] = Math.round(n * 100) / 100;
      }
    }
  }
  const targetTabungan = [];
  const idsGoal = new Set();
  (Array.isArray(src.targetTabungan) ? src.targetTabungan.slice(0, 30) : []).forEach((g, i) => {
    const ok = normalisasiTargetTabungan(g, i);
    if (ok && !idsGoal.has(ok.id)) { idsGoal.add(ok.id); targetTabungan.push(ok); }
  });
  const utangPiutang = [];
  const idsUp = new Set();
  for (const u of Array.isArray(src.utangPiutang) ? src.utangPiutang.slice(0, 60) : []) {
    const ok = normalisasiUtangPiutang(u);
    if (ok && !idsUp.has(ok.id)) { idsUp.add(ok.id); utangPiutang.push(ok); }
  }
  const anggaranTotal = Number.isFinite(Number(src.anggaranTotal)) && Number(src.anggaranTotal) > 0
    ? Math.round(Number(src.anggaranTotal) * 100) / 100
    : 0;
  const akun = [];
  const idsAkun = new Set();
  const rawAkun = Array.isArray(src.akun) && src.akun.length ? src.akun : akunBawaanDompet();
  rawAkun.slice(0, 20).forEach((a, i) => {
    const ok = normalisasiAkun(a, i);
    if (ok && !idsAkun.has(ok.id)) { idsAkun.add(ok.id); akun.push(ok); }
  });
  if (!akun.length) akun.push(...akunBawaanDompet());
  const hariGajian = Math.min(28, Math.max(1, Math.floor(Number(src.hariGajian) || 1)));
  const autoLockMenit = [0, 5, 15, 30].includes(Number(src.autoLockMenit)) ? Number(src.autoLockMenit) : 0;
  const kursManual = normalisasiKursManual(src.kursManual);
  const tampilkanDiBeranda = src.tampilkanDiBeranda !== false;
  return {
    v: VERSI_SKEMA_DOMPET,
    mataUang,
    sembunyiNominal: src.sembunyiNominal === true,
    pintasan: idsTx.has(src.pintasan?.id) ? {id:src.pintasan.id}
      : ['ringkasan','transaksi','langganan','anggaran','target'].includes(src.pintasan?.tab)
        ? {tab:src.pintasan.tab} : null,
    hariGajian,
    autoLockMenit,
    tampilkanDiBeranda,
    kursManual,
    anggaranTotal,
    anggaranKategori,
    kategoriKustom,
    akun,
    targetTabungan,
    utangPiutang,
    transaksi,
    langganan,
  };
}

export function dataDompetAwal() {
  return normalisasiDompetData({});
}

export function totalLanggananBulanan(langganan) {
  let total = 0;
  for (const s of Array.isArray(langganan) ? langganan : []) {
    if (!s || s.aktif === false) continue;
    if (s.siklus === 'mingguan') total += s.nominal * (52 / 12);
    else if (s.siklus === 'tahunan') total += s.nominal / 12;
    else total += s.nominal;
  }
  return Math.round(total * 100) / 100;
}

export function daftarLanggananMendatang(langganan, hariIniISO = tanggalHariIniISO(), batasHari = 30) {
  const hasil = [];
  for (const s of Array.isArray(langganan) ? langganan : []) {
    if (!s || s.aktif === false) continue;
    const sisaHari = selisihHariISO(hariIniISO, s.jatuhTempo);
    if (sisaHari <= batasHari) {
      hasil.push({
        ...s,
        sisaHari,
        mendesak: sisaHari <= 3,
        lewat: sisaHari < 0,
      });
    }
  }
  return hasil.sort((a, b) => a.sisaHari - b.sisaHari);
}

/**
 * Bangun acara kalender yang kompatibel 100% dengan docs/notes/kalender-acara-murni.js.
 * ID deterministik (`dompet-sub-{id}`) sehingga sinkron ulang tidak pernah menduplikasi acara.
 */
export function bangunAcaraLangganan(sub, mataUang = 'IDR', zonaWaktu = 'UTC') {
  if (!sub || sub.aktif === false) return null;
  const freq = sub.siklus === 'mingguan' ? 'mingguan' : (sub.siklus === 'tahunan' ? 'bulanan' : 'bulanan');
  const interval = sub.siklus === 'tahunan' ? 12 : 1;
  return {
    id: `dompet-sub-${sub.id}`,
    judul: `${sub.nama} · ${formatNominal(sub.nominal, mataUang, false)}`,
    sepanjangHari: true,
    tanggalMulai: sub.jatuhTempo,
    tanggalAkhir: sub.jatuhTempo,
    kategori: 'personal',
    penting: true,
    zonaWaktu: zonaWaktu || 'UTC',
    tag: ['dompet', 'langganan'],
    prioritas: 2,
    persiapanMenit: 15,
    pengulangan: { frekuensi: freq, interval, hari: [], sampai: null, kecuali: [], perubahan: [] },
  };
}

export function hitungRingkasanBulan(data, bulanYYYYMM = tanggalHariIniISO().slice(0, 7)) {
  const txList = Array.isArray(data?.transaksi) ? data.transaksi : [];
  const hg = Math.min(28, Math.max(1, Math.floor(Number(data?.hariGajian) || 1)));
  const bulanLalu = geserBulanYYYYMM(bulanYYYYMM, -1);
  const perIni = rentangPeriode(bulanYYYYMM, hg);
  const perLalu = rentangPeriode(bulanLalu, hg);
  let masuk = 0, keluar = 0, keluarLalu = 0, masukLalu = 0, jumlahTx = 0;
  const perKategori = {};

  for (const tx of txList) {
    if (tx.tipe === 'transfer') {
      if (dalamPeriode(tx.tanggal, perIni)) jumlahTx++;
      continue;
    }
    if (dalamPeriode(tx.tanggal, perIni)) {
      jumlahTx++;
      if (tx.tipe === 'masuk') masuk += tx.nominal;
      else {
        keluar += tx.nominal;
        perKategori[tx.kategori] = (perKategori[tx.kategori] || 0) + tx.nominal;
      }
    } else if (dalamPeriode(tx.tanggal, perLalu)) {
      if (tx.tipe === 'masuk') masukLalu += tx.nominal;
      else keluarLalu += tx.nominal;
    }
  }

  const kategoriUrut = Object.entries(perKategori)
    .map(([id, total]) => {
      const info = infoKategori(id, 'keluar', data?.kategoriKustom);
      const persen = keluar > 0 ? (total / keluar) * 100 : 0;
      const batas = Number(data?.anggaranKategori?.[id]) || 0;
      const rasioBatas = batas > 0 ? total / batas : 0;
      return {
        id,
        label: info.label,
        ikon: info.ikon,
        warna: info.warna,
        total: Math.round(total * 100) / 100,
        persen: Math.round(persen * 10) / 10,
        batas,
        rasioBatas,
        statusBatas: batas <= 0 ? 'tanpa' : (rasioBatas >= 1 ? 'lebih' : (rasioBatas >= 0.75 ? 'waspada' : 'aman')),
      };
    })
    .sort((a, b) => b.total - a.total);

  const anggaranTotal = Number(data?.anggaranTotal) || 0;
  const rasioTotal = anggaranTotal > 0 ? keluar / anggaranTotal : 0;
  const deltaKeluarPersen = keluarLalu > 0
    ? Math.round(((keluar - keluarLalu) / keluarLalu) * 100)
    : null;
  const savingsRate = hitungSavingsRate(masuk, keluar);

  return {
    bulan: bulanYYYYMM,
    bulanLalu,
    masuk: Math.round(masuk * 100) / 100,
    keluar: Math.round(keluar * 100) / 100,
    saldo: Math.round((masuk - keluar) * 100) / 100,
    savingsRate,
    masukLalu: Math.round(masukLalu * 100) / 100,
    keluarLalu: Math.round(keluarLalu * 100) / 100,
    deltaKeluarPersen,
    jumlahTx,
    kategoriUrut,
    perKategori,
    anggaranTotal,
    sisaAnggaranTotal: anggaranTotal > 0 ? Math.round((anggaranTotal - keluar) * 100) / 100 : null,
    rasioTotal,
    statusTotal: anggaranTotal <= 0 ? 'tanpa' : (rasioTotal >= 1 ? 'lebih' : (rasioTotal >= 0.75 ? 'waspada' : 'aman')),
    topKategori: kategoriUrut[0] || null,
    periode: perIni,
  };
}

export function seriArusKasHarian(data, bulanYYYYMM = tanggalHariIniISO().slice(0, 7)) {
  const hg = Math.min(28, Math.max(1, Math.floor(Number(data?.hariGajian) || 1)));
  const per = rentangPeriode(bulanYYYYMM, hg);
  const peta = [];
  const idxMap = new Map();
  let cur = per.mulai;
  let guard = 0;
  while (cur <= per.akhir && guard++ < 35) {
    idxMap.set(cur, peta.length);
    peta.push({ hari: Number(cur.slice(8, 10)), tanggal: cur, masuk: 0, keluar: 0 });
    cur = geserTanggalISO(cur, 1);
  }
  for (const tx of Array.isArray(data?.transaksi) ? data.transaksi : []) {
    if (tx.tipe === 'transfer') continue;
    const idx = idxMap.get(tx.tanggal);
    if (idx !== undefined) {
      if (tx.tipe === 'masuk') peta[idx].masuk += tx.nominal;
      else peta[idx].keluar += tx.nominal;
    }
  }
  return peta;
}

/**
 * Ekstrak kandidat transaksi dari teks hasil OCR struk belanja lokal.
 */
export function ekstrakStrukDariTeks(teksOcr, hariIniISO = tanggalHariIniISO()) {
  const teks = String(teksOcr || '').trim();
  if (!teks) return null;
  const baris = teks.split(/\r?\n/).map(b => b.trim()).filter(Boolean);
  if (!baris.length) return null;

  // Nama merchant biasanya di 1–2 baris pertama yang mengandung huruf
  const merchant = baris.slice(0, 4).find(b => /[a-zA-Z]{3,}/.test(b) && !/^(struk|receipt|invoice|nota|tgl|date)/i.test(b)) || '';

  // Prioritaskan baris TOTAL / GRAND TOTAL / JUMLAH / BAYAR
  let nominal = NaN;
  const rePrioritas = /(grand\s*total|total\s*bayar|total\s*belanja|total|jumlah|tagihan|amount\s*due)\D{0,16}(?:rp\.?|idr|\$|¥|€|rm)?\s*(\d[\d.,]*)/i;
  for (let i = baris.length - 1; i >= 0; i--) {
    const m = baris[i].match(rePrioritas);
    if (!m) continue;
    const kandidat = uraiAngkaMentah(m[2]);
    if (Number.isFinite(kandidat) && kandidat > 0) {
      if (!/sub\s*total/i.test(m[1]) || !Number.isFinite(nominal)) {
        nominal = kandidat;
        if (/grand\s*total|total\s*bayar|^total$/i.test(m[1].trim())) break;
      }
    }
  }
  // Fallback: cari angka harga terbesar di seluruh struk
  if (!Number.isFinite(nominal)) {
    const semua = teks.match(/(?:rp\.?|idr|\$|¥|€|rm)\s*\d[\d.,]*|\b\d{1,3}(?:[.,]\d{3})+\b/gi) || [];
    for (const s of semua) {
      const n = uraiAngkaMentah(s);
      if (Number.isFinite(n) && n > (nominal || 0)) nominal = n;
    }
  }
  if (!Number.isFinite(nominal) || nominal <= 0) return null;

  // Tanggal DD/MM/YYYY atau YYYY-MM-DD
  let tanggal = hariIniISO;
  const mIso = teks.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const mDmy = teks.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (mIso && tanggalISOValid(mIso[0])) tanggal = mIso[0];
  else if (mDmy) {
    const iso = `${mDmy[3]}-${mDmy[2].padStart(2, '0')}-${mDmy[1].padStart(2, '0')}`;
    if (tanggalISOValid(iso)) tanggal = iso;
  }

  const deteksi = deteksiKategori(`${merchant} ${teks.slice(0, 400)}`, 'keluar');
  const itemStruk = ekstrakItemStrukDariTeks(teks, uraiAngkaMentah);
  const catatanItem = itemStruk.length
    ? `OCR struk · ${itemStruk.slice(0, 5).map(it => `${it.nama}${it.qty > 1 ? ` x${it.qty}` : ''}`).join(', ')}`
    : 'OCR struk';
  return {
    tipe: 'keluar',
    nominal,
    kategori: deteksi.kategori,
    judul: merchant ? merchant.slice(0, 60) : infoKategori(deteksi.kategori, 'keluar').label,
    tanggal,
    itemStruk,
    catatan: catatanItem.slice(0, 280),
  };
}

/**
 * Penjawab pertanyaan natural bahasa Indonesia/Inggris lokal untuk Asisten Hara.
 */
export function jawabTanyaDompet(pertanyaan, data, hariIniISO = tanggalHariIniISO()) {
  const q = String(pertanyaan || '').toLowerCase();
  const bulan = bulanDariISO(hariIniISO);
  const ring = hitungRingkasanBulan(data, bulan);
  const mu = data?.mataUang || 'IDR';
  const sembunyi = !!data?.sembunyiNominal;
  const fmt = n => formatNominal(n, mu, sembunyi);

  if (/langganan|subscription|rutin|jatuh tempo|サブスク/.test(q)) {
    const bulanan = totalLanggananBulanan(data?.langganan);
    const mendatang = daftarLanggananMendatang(data?.langganan, hariIniISO, 7);
    if (!data?.langganan?.length) return 'Belum ada langganan tercatat di Dompet.';
    const infoSegera = mendatang.length
      ? ` Segera jatuh tempo: ${mendatang.slice(0, 3).map(s => `${s.nama} (${s.sisaHari < 0 ? 'lewat' : s.sisaHari === 0 ? 'hari ini' : `H-${s.sisaHari}`})`).join(', ')}.`
      : '';
    return `Total beban langganan aktif sekitar ${fmt(bulanan)}/bulan (${fmt(bulanan * 12)}/tahun).${infoSegera}`;
  }

  if (/boros|terbesar|terbanyak|paling|top|kategori|biggest|spend|カテゴリ/.test(q)) {
    if (!ring.topKategori) return 'Belum ada pengeluaran bulan ini untuk dianalisis.';
    const t = ring.topKategori;
    const kedua = ring.kategoriUrut[1];
    return `Pengeluaran terbesar bulan ini ada di ${t.label}: ${fmt(t.total)} (${t.persen}% dari total pengeluaran ${fmt(ring.keluar)}).`
      + (kedua ? ` Diikuti ${kedua.label} (${fmt(kedua.total)}).` : '');
  }

  if (/anggaran|budget|sisa|limit|batas|予算/.test(q)) {
    if (ring.anggaranTotal <= 0) return `Anggaran bulanan belum diatur. Pengeluaran bulan ini sejauh ini ${fmt(ring.keluar)}.`;
    const persen = Math.round(ring.rasioTotal * 100);
    return ring.sisaAnggaranTotal >= 0
      ? `Sisa anggaran bulan ini ${fmt(ring.sisaAnggaranTotal)} (${persen}% terpakai dari ${fmt(ring.anggaranTotal)}).`
      : `Anggaran bulan ini terlampaui ${fmt(Math.abs(ring.sisaAnggaranTotal))} (${persen}% dari ${fmt(ring.anggaranTotal)}).`;
  }

  if (ring.jumlahTx === 0) return 'Belum ada transaksi tercatat bulan ini di Dompet.';
  const delta = ring.deltaKeluarPersen === null
    ? ''
    : ` Pengeluaran ${ring.deltaKeluarPersen >= 0 ? 'naik' : 'turun'} ${Math.abs(ring.deltaKeluarPersen)}% dibanding bulan lalu.`;
  return `Ringkasan bulan ${bulan}: Pemasukan ${fmt(ring.masuk)}, Pengeluaran ${fmt(ring.keluar)}, Saldo bersih ${fmt(ring.saldo)}.${delta}`;
}

/* ── CSV RFC-4180 Aman (mitigasi injeksi rumus Spreadsheet) ── */
function selCsvAman(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function eksporTransaksiCsv(data) {
  const baris = ['tanggal,tipe,kategori,judul,nominal,akun,akun_tujuan,tag,catatan'];
  const urut = [...(data?.transaksi || [])].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  for (const tx of urut) {
    baris.push([
      selCsvAman(tx.tanggal),
      selCsvAman(tx.tipe),
      selCsvAman(tx.kategori),
      selCsvAman(tx.judul),
      String(tx.nominal),
      selCsvAman(tx.akunId || ''),
      selCsvAman(tx.akunTujuanId || ''),
      selCsvAman(Array.isArray(tx.tags) ? tx.tags.join(' ') : ''),
      selCsvAman(tx.catatan),
    ].join(','));
  }
  return '\uFEFF' + baris.join('\r\n');
}

function pecahBarisCsv(baris) {
  const hasil = [];
  let isi = '';
  let kutip = false;
  for (let i = 0; i < baris.length; i++) {
    const ch = baris[i];
    if (kutip) {
      if (ch === '"' && baris[i + 1] === '"') { isi += '"'; i++; }
      else if (ch === '"') kutip = false;
      else isi += ch;
    } else {
      if (ch === '"') kutip = true;
      else if (ch === ',') { hasil.push(isi); isi = ''; }
      else isi += ch;
    }
  }
  hasil.push(isi);
  return hasil;
}

export function imporTransaksiCsv(teksCsv) {
  const bersih = String(teksCsv || '').replace(/^\uFEFF/, '');
  const baris = bersih.split(/\r?\n/).filter(b => b.trim());
  if (baris.length < 2) return [];
  const header = pecahBarisCsv(baris[0]).map(h => h.trim().toLowerCase());
  const idx = nama => header.indexOf(nama);
  const iTgl = idx('tanggal');
  const iTipe = idx('tipe');
  const iKat = idx('kategori');
  const iJudul = idx('judul');
  const iNom = idx('nominal');
  const iAkun = idx('akun');
  const iAkunTujuan = idx('akun_tujuan');
  const iTag = idx('tag');
  const iCat = idx('catatan');
  if (iNom < 0) return [];
  const out = [];
  for (let i = 1; i < baris.length; i++) {
    const kol = pecahBarisCsv(baris[i]);
    const rawJudul = (kol[iJudul] || '').replace(/^'/, '');
    const rawCat = (kol[iCat] || '').replace(/^'/, '');
    const tx = normalisasiTransaksi({
      tanggal: kol[iTgl],
      tipe: kol[iTipe],
      kategori: kol[iKat],
      judul: rawJudul,
      nominal: Number(String(kol[iNom] || '').replace(/[^\d.-]/g, '')),
      akunId: iAkun >= 0 ? kol[iAkun] : '',
      akunTujuanId: iAkunTujuan >= 0 ? kol[iAkunTujuan] : '',
      tags: iTag >= 0 ? kol[iTag] : '',
      catatan: rawCat,
    });
    if (tx) out.push(tx);
  }
  return out;
}
