/* Dompet Pribadi — Logika Murni Batch 2 (0 DOM, 100% offline):
   - #4 Kategori Kustom & Tag Bebas (#liburan, #proyek)
   - #7 Kalender No-Spend Day, Tren 6–12 Bulan & Savings Rate
   - #9 Evaluasi Langganan (Wajib/Opsional, Free Trial H-1, Riwayat Harga, Kalkulator Hemat)
   - #10 Target Tabungan (Sinking Funds)
   - #11 Cicilan / Utang / Piutang */

const RE_WARNA = /^#[0-9a-fA-F]{6}$/;
const IKON_KUSTOM_SAH = new Set([
  'i-star', 'i-heart', 'i-store', 'i-bolt', 'i-film', 'i-book', 'i-coin',
  'i-move', 'i-utensils', 'i-sparkle', 'i-arch', 'i-phone', 'i-receipt', 'i-circle',
]);

export const IKON_KUSTOM_PILIHAN = Object.freeze([
  'i-star', 'i-heart', 'i-utensils', 'i-move', 'i-store', 'i-bolt', 'i-film', 'i-book', 'i-phone', 'i-arch',
]);

export const WARNA_KUSTOM_PILIHAN = Object.freeze([
  '#C46D3B', '#3F6F5B', '#2F6E8F', '#6A5B9A', '#B84B4B', '#9A5B7B', '#8C6239', '#4A6B8A',
]);

function buatId(prefiks) {
  return `${prefiks}-${globalThis.crypto?.randomUUID?.()?.slice(0, 10) || Math.random().toString(36).slice(2, 10)}`;
}

function isoValid(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function selisihHari(dariISO, keISO) {
  if (!isoValid(dariISO) || !isoValid(keISO)) return 0;
  const [y1, m1, d1] = dariISO.split('-').map(Number);
  const [y2, m2, d2] = keISO.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

function geserHari(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + delta));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

function geserBln(yyyyMm, delta) {
  const [y, m] = yyyyMm.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
}

/* ── #4 Kategori Kustom & Tag Bebas ── */
export function normalisasiKategoriKustom(item) {
  if (!item || typeof item !== 'object') return null;
  const label = String(item.label || '').trim().slice(0, 32);
  if (!label) return null;
  const tipe = item.tipe === 'masuk' ? 'masuk' : 'keluar';
  const rawId = String(item.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = rawId.startsWith('k-') ? rawId.slice(0, 48) : (rawId ? `k-${rawId}`.slice(0, 48) : buatId('k'));
  const ikon = IKON_KUSTOM_SAH.has(item.ikon) ? item.ikon : 'i-star';
  const warna = RE_WARNA.test(String(item.warna || '')) ? item.warna : '#4A6B8A';
  return { id, tipe, label, ikon, warna, kustom: true };
}

export function normalisasiTags(input) {
  const mentah = Array.isArray(input)
    ? input
    : String(input || '').split(/[,;\s]+/);
  const hasil = [];
  const sudah = new Set();
  for (const r of mentah) {
    const bersih = String(r || '').trim().toLowerCase().replace(/^#+/, '').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 24);
    if (!bersih || sudah.has(bersih)) continue;
    sudah.add(bersih);
    hasil.push(bersih);
    if (hasil.length >= 8) break;
  }
  return hasil;
}

export function ekstrakTagDariTeks(teks) {
  const matches = String(teks || '').match(/#([\p{L}\p{N}_-]{1,24})/gu) || [];
  const tags = normalisasiTags(matches);
  const bersih = String(teks || '').replace(/#[\p{L}\p{N}_-]{1,24}/gu, ' ').replace(/\s+/g, ' ').trim();
  return { tags, bersih };
}

export function daftarTagPopuler(transaksi, batas = 12) {
  const hitung = new Map();
  for (const tx of Array.isArray(transaksi) ? transaksi : []) {
    for (const tag of Array.isArray(tx?.tags) ? tx.tags : []) {
      hitung.set(tag, (hitung.get(tag) || 0) + 1);
    }
  }
  return [...hitung.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, batas)
    .map(([tag, jumlah]) => ({ tag, jumlah }));
}

/* ── #7 Kalender No-Spend Day, Tren 6–12 Bulan & Savings Rate ── */
export function hitungSavingsRate(masuk, keluar) {
  const m = Number(masuk) || 0;
  const k = Number(keluar) || 0;
  if (m <= 0) return null;
  return Math.round(((m - k) / m) * 1000) / 10;
}

export function hitungNoSpendPeriode(transaksi, periode, hariIniISO) {
  const perHari = new Map();
  for (const tx of Array.isArray(transaksi) ? transaksi : []) {
    if (!tx || tx.tipe !== 'keluar') continue;
    if (tx.tanggal < periode.mulai || tx.tanggal > periode.akhir) continue;
    perHari.set(tx.tanggal, (perHari.get(tx.tanggal) || 0) + tx.nominal);
  }
  const daftar = [];
  let cur = periode.mulai;
  let guard = 0;
  let totalNoSpend = 0;
  let streakSaatIni = 0;
  let streakTerbaik = 0;
  let jalan = 0;
  let maksKeluar = 0;
  for (const v of perHari.values()) if (v > maksKeluar) maksKeluar = v;

  while (cur <= periode.akhir && guard++ < 35) {
    const keluar = Math.round((perHari.get(cur) || 0) * 100) / 100;
    const masaDepan = cur > hariIniISO;
    const tanpaBelanja = !masaDepan && keluar <= 0;
    let level = 0;
    if (masaDepan) level = -1;
    else if (keluar <= 0) level = 0;
    else if (maksKeluar > 0) {
      const r = keluar / maksKeluar;
      level = r <= 0.33 ? 1 : (r <= 0.66 ? 2 : 3);
    }
    if (tanpaBelanja) {
      totalNoSpend++;
      jalan++;
      if (jalan > streakTerbaik) streakTerbaik = jalan;
      streakSaatIni = jalan;
    } else if (!masaDepan) {
      jalan = 0;
      streakSaatIni = 0;
    }
    daftar.push({ tanggal: cur, hari: Number(cur.slice(8, 10)), keluar, tanpaBelanja, masaDepan, level });
    cur = geserHari(cur, 1);
  }
  return { daftar, totalNoSpend, streakTerbaik, streakSaatIni, maksKeluar };
}

export function seriTrenBulanan(data, bulanAkhir, jumlahBulan = 6, fnRingkas) {
  const n = jumlahBulan === 12 ? 12 : 6;
  const hasil = [];
  for (let i = n - 1; i >= 0; i--) {
    const bln = geserBln(bulanAkhir, -i);
    const r = fnRingkas(data, bln);
    hasil.push({
      bulan: bln,
      label: bln.slice(5, 7),
      masuk: r.masuk,
      keluar: r.keluar,
      saldo: r.saldo,
      savingsRate: hitungSavingsRate(r.masuk, r.keluar),
    });
  }
  return hasil;
}

/* ── #9 Evaluasi Langganan (Wajib/Opsional, Free Trial H-1, Riwayat Harga, Kalkulator Hemat) ── */
export function normalisasiRiwayatHarga(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const e of list.slice(-24)) {
    const nom = Number(e?.nominal);
    if (!Number.isFinite(nom) || nom <= 0) continue;
    out.push({ tanggal: isoValid(e?.tanggal) ? e.tanggal : '', nominal: Math.round(nom * 100) / 100 });
  }
  return out;
}

export function daftarTrialMendatang(langganan, hariIniISO) {
  const hasil = [];
  for (const s of Array.isArray(langganan) ? langganan : []) {
    if (!s || s.aktif === false || !isoValid(s.ujiCobaAkhir)) continue;
    const sisa = selisihHari(hariIniISO, s.ujiCobaAkhir);
    if (sisa >= 0 && sisa <= 3) hasil.push({ ...s, sisaTrial: sisa, kritis: sisa <= 1 });
  }
  return hasil.sort((a, b) => a.sisaTrial - b.sisaTrial);
}

export function hitungEvaluasiLangganan(langganan) {
  let wajibBulanan = 0, opsionalBulanan = 0, jumlahOpsional = 0, naikHarga = 0;
  for (const s of Array.isArray(langganan) ? langganan : []) {
    if (!s || s.aktif === false) continue;
    const bln = s.siklus === 'mingguan' ? s.nominal * (52 / 12)
      : (s.siklus === 'tahunan' ? s.nominal / 12 : s.nominal);
    if (s.sifat === 'opsional') { opsionalBulanan += bln; jumlahOpsional++; }
    else wajibBulanan += bln;
    const rw = Array.isArray(s.riwayatHarga) ? s.riwayatHarga : [];
    if (rw.length >= 2 && rw[rw.length - 1].nominal > rw[0].nominal) naikHarga++;
  }
  const r2 = n => Math.round(n * 100) / 100;
  return {
    wajibBulanan: r2(wajibBulanan),
    opsionalBulanan: r2(opsionalBulanan),
    hematTahunanOpsional: r2(opsionalBulanan * 12),
    jumlahOpsional,
    naikHarga,
  };
}

/* ── #10 Target Tabungan (Sinking Funds) ── */
export function normalisasiTargetTabungan(item, idx = 0) {
  if (!item || typeof item !== 'object') return null;
  const nama = String(item.nama || '').trim().slice(0, 60);
  const target = Number(item.target);
  if (!nama || !Number.isFinite(target) || target <= 0) return null;
  const terkumpul = Math.max(0, Number(item.terkumpul) || 0);
  const warna = RE_WARNA.test(String(item.warna || ''))
    ? item.warna
    : WARNA_KUSTOM_PILIHAN[idx % WARNA_KUSTOM_PILIHAN.length];
  return {
    id: String(item.id || buatId('goal')).slice(0, 64),
    nama,
    target: Math.round(target * 100) / 100,
    terkumpul: Math.round(terkumpul * 100) / 100,
    tenggat: isoValid(item.tenggat) ? item.tenggat : '',
    akunId: typeof item.akunId === 'string' ? item.akunId.trim().slice(0, 64) : '',
    warna,
  };
}

export function hitungProgresTarget(goal, hariIniISO) {
  const sisa = Math.max(0, Math.round((goal.target - goal.terkumpul) * 100) / 100);
  const persen = goal.target > 0 ? Math.min(100, Math.round((goal.terkumpul / goal.target) * 100)) : 0;
  const tercapai = sisa <= 0;
  let sisaHari = null, wajibPerBulan = 0, wajibPerHari = 0;
  if (!tercapai && isoValid(goal.tenggat)) {
    sisaHari = Math.max(1, selisihHari(hariIniISO, goal.tenggat));
    wajibPerHari = Math.round((sisa / sisaHari) * 100) / 100;
    wajibPerBulan = Math.round((sisa / Math.max(1, sisaHari / 30)) * 100) / 100;
  }
  return { sisa, persen, tercapai, sisaHari, wajibPerHari, wajibPerBulan };
}

/* ── #11 Cicilan / Utang / Piutang ── */
export function normalisasiUtangPiutang(item) {
  if (!item || typeof item !== 'object') return null;
  const nama = String(item.nama || '').trim().slice(0, 64);
  const nominalTotal = Number(item.nominalTotal);
  if (!nama || !Number.isFinite(nominalTotal) || nominalTotal <= 0) return null;
  const jenis = item.jenis === 'piutang' ? 'piutang' : 'utang';
  const sudahBayar = Math.min(nominalTotal, Math.max(0, Number(item.sudahBayar) || 0));
  const cicilanPerBulan = Math.max(0, Number(item.cicilanPerBulan) || 0);
  const lunas = item.lunas === true || sudahBayar >= nominalTotal;
  return {
    id: String(item.id || buatId('up')).slice(0, 64),
    jenis,
    nama,
    pihak: String(item.pihak || '').trim().slice(0, 60),
    nominalTotal: Math.round(nominalTotal * 100) / 100,
    sudahBayar: Math.round(sudahBayar * 100) / 100,
    cicilanPerBulan: Math.round(cicilanPerBulan * 100) / 100,
    jatuhTempo: isoValid(item.jatuhTempo) ? item.jatuhTempo : '',
    catatan: String(item.catatan || '').trim().slice(0, 200),
    lunas,
  };
}

export function ringkasUtangPiutang(daftar) {
  let sisaUtang = 0, sisaPiutang = 0, aktifUtang = 0, aktifPiutang = 0;
  for (const x of Array.isArray(daftar) ? daftar : []) {
    if (!x || x.lunas) continue;
    const sisa = Math.max(0, x.nominalTotal - x.sudahBayar);
    if (x.jenis === 'piutang') { sisaPiutang += sisa; aktifPiutang++; }
    else { sisaUtang += sisa; aktifUtang++; }
  }
  return {
    sisaUtang: Math.round(sisaUtang * 100) / 100,
    sisaPiutang: Math.round(sisaPiutang * 100) / 100,
    aktifUtang,
    aktifPiutang,
    posisiBersih: Math.round((sisaPiutang - sisaUtang) * 100) / 100,
  };
}
