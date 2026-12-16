/* ══ Kalkulator Khusus (Specialized Calculators — Pure-JS, Offline, Presisi Rapi) ══
   - Persentase, Diskon Bertingkat + PPN, Tip, Split Bill Pro (+ format WA & pembulatan Rp)
   - Tanggal (+ hari kerja Senin–Jumat), Usia (+ hitung mundur ulang tahun)
   - Pinjaman / Cicilan (Anuitas & Flat + jadwal amortisasi)
   - Bunga Sederhana & Majemuk (re-use hitungBungaMajemuk bila tanpa setoran rutin)
   - Bonus harian: BBM / Perjalanan, BMI, IPK/GPA, Rasio / Skala */

import { hitungBungaMajemuk } from '../asisten/kalkulator-lokal.js?v=20261216024527';
import { rapikanPresisi } from './mesin.js?v=20261216024527';

const num = (v, def = 0) => { const n = Number(v); return Number.isFinite(n) ? n : def; };

export function bulatkanRp(nilai, kelipatan = 0) {
  const n = rapikanPresisi(num(nilai));
  const k = Math.max(0, num(kelipatan));
  if (!k) return Math.round(n);
  return Math.ceil(n / k) * k;
}

/* ── 1. Percentage Calculator ── */
export function hitungPersentase({ mode = 'dari', a = 0, b = 0 } = {}) {
  const x = num(a), y = num(b);
  if (mode === 'berapa') {
    if (y === 0) return { ok: false, galat: 'Nilai dasar tidak boleh 0.' };
    return { ok: true, hasil: rapikanPresisi((x / y) * 100), satuan: '%', ringkas: `${x} adalah ${rapikanPresisi((x / y) * 100)}% dari ${y}` };
  }
  if (mode === 'ubah') {
    if (x === 0) return { ok: false, galat: 'Nilai awal tidak boleh 0.' };
    const delta = rapikanPresisi(((y - x) / Math.abs(x)) * 100);
    return { ok: true, hasil: delta, satuan: '%', ringkas: `${delta >= 0 ? 'Naik' : 'Turun'} ${Math.abs(delta)}%` };
  }
  if (mode === 'tambah') {
    const h = rapikanPresisi(y * (1 + x / 100));
    return { ok: true, hasil: h, satuan: '', ringkas: `${y} + ${x}% = ${h}` };
  }
  if (mode === 'kurang') {
    const h = rapikanPresisi(y * (1 - x / 100));
    return { ok: true, hasil: h, satuan: '', ringkas: `${y} - ${x}% = ${h}` };
  }
  const h = rapikanPresisi((x / 100) * y);
  return { ok: true, hasil: h, satuan: '', ringkas: `${x}% dari ${y} = ${h}` };
}

/* ── 2. Discount Calculator (tunggal atau bertingkat + PPN opsional) ── */
export function hitungDiskon({ hargaAwal = 0, diskon1 = 0, diskon2 = 0, ppnPersen = 0 } = {}) {
  const awal = Math.max(0, num(hargaAwal));
  const d1 = Math.min(100, Math.max(0, num(diskon1)));
  const d2 = Math.min(100, Math.max(0, num(diskon2)));
  const ppn = Math.min(100, Math.max(0, num(ppnPersen)));
  const setelahD1 = awal * (1 - d1 / 100);
  const setelahD2 = setelahD1 * (1 - d2 / 100);
  const hemat = rapikanPresisi(awal - setelahD2);
  const nominalPpn = rapikanPresisi(setelahD2 * (ppn / 100));
  const totalAkhir = rapikanPresisi(setelahD2 + nominalPpn);
  const diskonEfektif = awal > 0 ? rapikanPresisi(((awal - setelahD2) / awal) * 100) : 0;
  return {
    hargaAwal: awal,
    setelahDiskon: rapikanPresisi(setelahD2),
    hemat,
    diskonEfektif,
    nominalPpn,
    totalAkhir,
  };
}

/* ── 3. Tip Calculator ── */
export function hitungTip({ tagihan = 0, tipPersen = 10, pajakPersen = 0, orang = 1 } = {}) {
  const base = Math.max(0, num(tagihan));
  const n = Math.max(1, Math.round(num(orang, 1)));
  const pajak = rapikanPresisi(base * (Math.max(0, num(pajakPersen)) / 100));
  const tip = rapikanPresisi(base * (Math.max(0, num(tipPersen)) / 100));
  const total = rapikanPresisi(base + pajak + tip);
  return {
    tagihan: base,
    pajak,
    tip,
    total,
    perOrang: rapikanPresisi(total / n),
    tipPerOrang: rapikanPresisi(tip / n),
    orang: n,
  };
}

/* ── 4. Split Bill Pro (rata atau custom nominal + pembulatan Rp + teks WhatsApp) ── */
export function hitungSplitBill({
  judul = 'Patungan Tagihan',
  subtotal = 0,
  orang = 2,
  pajakPersen = 11,
  servicePersen = 0,
  tipPersen = 0,
  pembulatanRp = 0,
  rincianOrang = [], /* opsional: [{ nama, nominal }] */
} = {}) {
  const sub = Math.max(0, num(subtotal));
  const pjk = Math.max(0, num(pajakPersen));
  const svc = Math.max(0, num(servicePersen));
  const tip = Math.max(0, num(tipPersen));
  const faktor = 1 + (pjk + svc + tip) / 100;

  const nominalService = Math.round(sub * (svc / 100));
  const nominalPajak = Math.round(sub * (pjk / 100));
  const nominalTip = Math.round(sub * (tip / 100));

  const daftarCustom = (Array.isArray(rincianOrang) ? rincianOrang : [])
    .filter(x => x && num(x.nominal) >= 0 && String(x.nama || '').trim());

  let daftar = [];
  if (daftarCustom.length) {
    const sumCustom = daftarCustom.reduce((s, x) => s + num(x.nominal), 0);
    const totalSub = Math.max(sub, sumCustom);
    daftar = daftarCustom.map(x => {
      const mentah = num(x.nominal) * faktor;
      const bayar = bulatkanRp(mentah, pembulatanRp);
      return { nama: String(x.nama).trim(), subtotal: num(x.nominal), bayar };
    });
    const total = daftar.reduce((s, x) => s + x.bayar, 0);
    return {
      mode: 'custom',
      subtotal: totalSub,
      nominalService: Math.round(totalSub * (svc / 100)),
      nominalPajak: Math.round(totalSub * (pjk / 100)),
      nominalTip: Math.round(totalSub * (tip / 100)),
      total,
      perOrang: Math.round(total / daftar.length),
      daftar,
      teksWa: buatRingkasanWa(judul, daftar, total, { nominalPajak: Math.round(totalSub * (pjk / 100)), nominalService: Math.round(totalSub * (svc / 100)), nominalTip: Math.round(totalSub * (tip / 100)) }),
    };
  }

  const n = Math.max(1, Math.round(num(orang, 2)));
  const totalMentah = sub + nominalService + nominalPajak + nominalTip;
  const perOrang = bulatkanRp(totalMentah / n, pembulatanRp);
  for (let i = 0; i < n; i++) {
    daftar.push({ nama: `Orang ${i + 1}`, subtotal: Math.round(sub / n), bayar: perOrang });
  }
  const total = perOrang * n;
  return {
    mode: 'rata',
    subtotal: sub,
    nominalService,
    nominalPajak,
    nominalTip,
    total,
    perOrang,
    orang: n,
    daftar,
    teksWa: buatRingkasanWa(judul, daftar, total, { nominalPajak, nominalService, nominalTip }),
  };
}

function buatRingkasanWa(judul, daftar, total, { nominalPajak, nominalService, nominalTip }) {
  const rp = n => `Rp${Math.round(n).toLocaleString('id-ID')}`;
  const baris = [
    `*${judul || 'Split Bill'}*`,
    nominalService ? `Service: ${rp(nominalService)}` : '',
    nominalPajak ? `Pajak: ${rp(nominalPajak)}` : '',
    nominalTip ? `Tip: ${rp(nominalTip)}` : '',
    `Total: *${rp(total)}*`,
    '',
    ...daftar.map(d => `• ${d.nama}: ${rp(d.bayar)}`),
  ].filter((x, i, arr) => x !== '' || (arr[i - 1] !== '' && i > 0));
  return baris.join('\n').trim();
}

/* ── 5. Date Calculator (+ hari kerja Senin–Jumat) ── */
function parseIsoUtc(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
    return null;
  }
  return d;
}

const fmtIso = d => d.toISOString().slice(0, 10);
const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function hitungSelisihTanggal(dariIso, keIso) {
  const a = parseIsoUtc(dariIso);
  const b = parseIsoUtc(keIso);
  if (!a || !b) return { ok: false, galat: 'Format tanggal harus YYYY-MM-DD.' };
  const arah = b >= a ? 1 : -1;
  const awal = arah === 1 ? a : b;
  const akhir = arah === 1 ? b : a;
  const totalHari = Math.round((akhir - awal) / 86400000);

  let hariKerja = 0;
  const cur = new Date(awal.getTime());
  for (let i = 0; i < totalHari; i++) {
    const dow = cur.getUTCDay();
    if (dow >= 1 && dow <= 5) hariKerja++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return {
    ok: true,
    totalHari: totalHari * arah,
    hariAbsolut: totalHari,
    minggu: rapikanPresisi(totalHari / 7),
    hariKerja: hariKerja * arah,
    hariDari: HARI_ID[a.getUTCDay()],
    hariKe: HARI_ID[b.getUTCDay()],
  };
}

export function tambahKurangTanggal(dariIso, { hari = 0, minggu = 0, bulan = 0 } = {}) {
  const d = parseIsoUtc(dariIso);
  if (!d) return { ok: false, galat: 'Format tanggal harus YYYY-MM-DD.' };
  if (bulan) d.setUTCMonth(d.getUTCMonth() + Math.round(num(bulan)));
  d.setUTCDate(d.getUTCDate() + Math.round(num(hari)) + Math.round(num(minggu)) * 7);
  return { ok: true, tanggal: fmtIso(d), hariNama: HARI_ID[d.getUTCDay()] };
}

/* ── 6. Age Calculator (+ hitung mundur ulang tahun berikutnya) ── */
export function hitungUsia(lahirIso, acuanIso = '') {
  const lahir = parseIsoUtc(lahirIso);
  const kini = acuanIso ? parseIsoUtc(acuanIso) : parseIsoUtc(new Date().toISOString().slice(0, 10));
  if (!lahir || !kini) return { ok: false, galat: 'Format tanggal lahir tidak valid.' };
  if (lahir > kini) return { ok: false, galat: 'Tanggal lahir tidak boleh di masa depan.' };

  let tahun = kini.getUTCFullYear() - lahir.getUTCFullYear();
  let bulan = kini.getUTCMonth() - lahir.getUTCMonth();
  let hari = kini.getUTCDate() - lahir.getUTCDate();
  if (hari < 0) {
    bulan -= 1;
    const prevLast = new Date(Date.UTC(kini.getUTCFullYear(), kini.getUTCMonth(), 0)).getUTCDate();
    hari += prevLast;
  }
  if (bulan < 0) { tahun -= 1; bulan += 12; }

  const totalHari = Math.round((kini - lahir) / 86400000);
  const nextBday = new Date(Date.UTC(kini.getUTCFullYear(), lahir.getUTCMonth(), lahir.getUTCDate()));
  if (nextBday < kini) nextBday.setUTCFullYear(nextBday.getUTCFullYear() + 1);
  const menujuUltah = Math.round((nextBday - kini) / 86400000);

  return {
    ok: true,
    tahun,
    bulan,
    hari,
    totalHari,
    totalMinggu: Math.floor(totalHari / 7),
    totalJam: totalHari * 24,
    hariLahir: HARI_ID[lahir.getUTCDay()],
    menujuUltah,
    ultahBerikutnya: fmtIso(nextBday),
  };
}

/* ── 7. Loan / Cicilan Calculator (Anuitas & Flat + Jadwal Amortisasi) ── */
export function hitungPinjaman({ pokok = 0, bungaTahunan = 0, tenorBulan = 12, metode = 'anuitas' } = {}) {
  const P = Math.max(0, num(pokok));
  const n = Math.max(1, Math.min(600, Math.round(num(tenorBulan, 12))));
  const rTahunan = Math.max(0, num(bungaTahunan));
  const rBulan = rTahunan / 100 / 12;
  const jadwal = [];

  if (metode === 'flat') {
    const pokokBln = P / n;
    const bungaBln = P * rBulan;
    const cicilan = pokokBln + bungaBln;
    let sisa = P;
    for (let i = 1; i <= n; i++) {
      sisa = Math.max(0, sisa - pokokBln);
      jadwal.push({
        bulan: i,
        cicilan: Math.round(cicilan),
        pokok: Math.round(pokokBln),
        bunga: Math.round(bungaBln),
        sisa: Math.round(sisa),
      });
    }
    const totalBayar = Math.round(cicilan * n);
    return {
      metode: 'flat',
      pokok: P,
      tenorBulan: n,
      bungaTahunan: rTahunan,
      cicilanBulanan: Math.round(cicilan),
      totalBunga: Math.round(bungaBln * n),
      totalBayar,
      persenPokok: totalBayar > 0 ? Math.round((P / totalBayar) * 100) : 100,
      jadwal,
    };
  }

  /* Anuitas (default bank / KPR / kendaraan) */
  const cicilan = rBulan === 0 ? P / n : (P * rBulan * Math.pow(1 + rBulan, n)) / (Math.pow(1 + rBulan, n) - 1);
  let sisa = P;
  let totalBunga = 0;
  for (let i = 1; i <= n; i++) {
    const bunga = sisa * rBulan;
    const pBayar = Math.min(sisa, cicilan - bunga);
    sisa = Math.max(0, sisa - pBayar);
    totalBunga += bunga;
    jadwal.push({
      bulan: i,
      cicilan: Math.round(cicilan),
      pokok: Math.round(pBayar),
      bunga: Math.round(bunga),
      sisa: Math.round(sisa),
    });
  }
  const totalBayar = Math.round(cicilan * n);
  return {
    metode: 'anuitas',
    pokok: P,
    tenorBulan: n,
    bungaTahunan: rTahunan,
    cicilanBulanan: Math.round(cicilan),
    totalBunga: Math.round(totalBunga),
    totalBayar,
    persenPokok: totalBayar > 0 ? Math.round((P / totalBayar) * 100) : 100,
    jadwal,
  };
}

/* ── 8. Simple & Compound Interest (+ setoran rutin bulanan) ── */
export function hitungBungaSederhana({ pokok = 0, bungaTahunan = 0, tahun = 1 } = {}) {
  const P = Math.max(0, num(pokok));
  const r = num(bungaTahunan) / 100;
  const t = Math.max(0, num(tahun));
  const bunga = rapikanPresisi(P * r * t);
  const akhir = rapikanPresisi(P + bunga);
  return { pokok: P, bunga, akhir, tahun: t };
}

export function hitungBungaMajemukPro({ pokok = 0, bungaTahunan = 0, tahun = 1, setoranBulanan = 0 } = {}) {
  const P = Math.max(0, num(pokok));
  const t = Math.max(0, Math.min(100, num(tahun)));
  const pmt = Math.max(0, num(setoranBulanan));
  if (pmt === 0) {
    const r = hitungBungaMajemuk({ pokok: P, persenTahunan: num(bungaTahunan), tahun: t });
    if (!r.ok) return { ok: false, galat: r.galat };
    return { ok: true, pokok: P, totalSetoran: P, bunga: r.bunga, akhir: r.akhir };
  }
  const n = Math.round(t * 12);
  const rb = num(bungaTahunan) / 100 / 12;
  const fvPokok = P * Math.pow(1 + rb, n);
  const fvSetor = rb === 0 ? pmt * n : pmt * ((Math.pow(1 + rb, n) - 1) / rb);
  const akhir = rapikanPresisi(fvPokok + fvSetor);
  const totalSetoran = rapikanPresisi(P + pmt * n);
  return { ok: true, pokok: P, totalSetoran, bunga: rapikanPresisi(akhir - totalSetoran), akhir };
}

/* ── 9. Bonus Harian: BBM, BMI, IPK/GPA, Rasio ── */
export function hitungBbm({ jarakKm = 0, konsumsiKmPerL = 12, hargaPerL = 10000 } = {}) {
  const d = Math.max(0, num(jarakKm));
  const k = Math.max(0.1, num(konsumsiKmPerL, 12));
  const h = Math.max(0, num(hargaPerL));
  const liter = rapikanPresisi(d / k);
  const biaya = Math.round(liter * h);
  return { liter, biaya, biayaPerKm: d > 0 ? Math.round(biaya / d) : 0 };
}

export function hitungBmi({ beratKg = 0, tinggiCm = 0 } = {}) {
  const b = Math.max(0, num(beratKg));
  const tM = Math.max(0.1, num(tinggiCm) / 100);
  const bmi = rapikanPresisi(b / (tM * tM));
  let kategori = 'Normal';
  if (bmi < 18.5) kategori = 'Kurus';
  else if (bmi < 25) kategori = 'Normal';
  else if (bmi < 30) kategori = 'Berlebih';
  else kategori = 'Obesitas';
  return { bmi, kategori };
}

export function hitungRasio({ a = 1, b = 1, nilaiBaruA = 1 } = {}) {
  const x = num(a, 1), y = num(b, 1), na = num(nilaiBaruA, 1);
  if (x === 0) return { ok: false, galat: 'Nilai A tidak boleh 0.' };
  return { ok: true, nilaiBaruB: rapikanPresisi((y / x) * na), skala: rapikanPresisi(na / x) };
}

const BOBOT_HURUF_IPK = {
  A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7,
  'C+': 2.3, C: 2.0, 'C-': 1.7, D: 1.0, E: 0.0, F: 0.0,
};

export function hitungIpk(daftar = []) {
  const items = Array.isArray(daftar) ? daftar : [];
  let totalSks = 0;
  let totalMutu = 0;
  const rincian = [];
  for (const raw of items) {
    if (!raw) continue;
    const sks = Math.max(0, num(raw.sks));
    if (!sks) continue;
    let bobot;
    if (typeof raw.nilai === 'string' && raw.nilai.trim()) {
      const k = raw.nilai.trim().toUpperCase();
      bobot = k in BOBOT_HURUF_IPK ? BOBOT_HURUF_IPK[k] : Number(k.replace(',', '.'));
    } else {
      bobot = Number(raw.bobot ?? raw.nilai);
    }
    if (!Number.isFinite(bobot)) continue;
    const clamped = Math.max(0, Math.min(4, bobot));
    const mutu = rapikanPresisi(sks * clamped);
    totalSks += sks;
    totalMutu += mutu;
    rincian.push({ nama: String(raw.nama || '').trim(), sks, bobot: clamped, mutu });
  }
  if (!totalSks) return { ok: false, galat: 'Masukkan minimal satu mata kuliah dengan SKS > 0.', totalSks: 0, totalMutu: 0, ipk: 0, predikat: '-', rincian: [] };
  const ipk = rapikanPresisi(totalMutu / totalSks, 2);
  let predikat = 'Perlu Perbaikan';
  if (ipk >= 3.51) predikat = 'Cum Laude';
  else if (ipk >= 3.0) predikat = 'Sangat Memuaskan';
  else if (ipk >= 2.75) predikat = 'Memuaskan';
  else if (ipk >= 2.0) predikat = 'Cukup';
  return { ok: true, totalSks: rapikanPresisi(totalSks), totalMutu: rapikanPresisi(totalMutu), ipk, predikat, rincian };
}
